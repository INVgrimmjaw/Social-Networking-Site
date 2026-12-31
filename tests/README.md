# InspyreX end-to-end tests

Checks that drive the real app the way people use it: API calls, and a real browser (headless Microsoft Edge)
clicking through the site. They run against a **throwaway copy** of InspyreX with its own database, so your own
data, uploads and running app are never touched.

## Run them

```bash
cd tests
npm install      # once: the throwaway PostgreSQL and its client
npm test         # every suite, about 10–15 minutes
npm test -- chat-api-test story-ui-test     # only some suites
```

You need Node 22+, the project's own packages installed (`npm install` in `Backend` and `Frontend`), and Microsoft
Edge (set `EDGE_PATH` if it isn't in the usual place). `run-all.mjs` then:

1. starts PostgreSQL on port **54329** (files in `.tmp/pg-data`, wiped at the start of each run),
2. creates the tables with `prisma db push`,
3. starts a test backend on **3999** (rate limits off, uploads in `.tmp/uploads`, emails saved in `.tmp/outbox`
   instead of sent) and the website on **5174**,
4. runs each suite in order, writing **`logs/<date>/<suite>.log`** and **`logs/<date>/summary.log`**,
5. builds the website and starts a production-mode backend on **3998** for `production-test`,
6. stops everything it started.

Your own app can keep running on 4000 and 5173. Settings the runner doesn't set itself (such as
`GOOGLE_CLIENT_ID`) come from `Backend/src/.env`, as when you start the backend yourself. The servers' own output
goes to `.tmp/*.log` if you need to investigate a failure.

Signing up emails a code that must be entered before the account exists. Suites sign up with `signUp` from
`harness/signup.mjs`, which reads the code from `.tmp/outbox/<address>.json` and finishes the sign-up.

"Continue with Google" is tested without Google: each run makes a key pair, gives the test backend the public key
(`GOOGLE_TEST_SIGNING_KEY`, which production refuses), and `harness/google.mjs` signs ID tokens with the private key
(`.tmp/google-test-key.pem`). The backend needs `GOOGLE_CLIENT_ID` in `Backend/src/.env` for these suites.

## The suites

| Suite | Checks |
|---|---|
| `api/chat-api-test` | People search (including `%` and `_` typed literally), starting chats, sending messages and their length limit, outsiders kept out (404), paging limits, marking read, unread counts |
| `api/notifications-api-test` | Login required, no private details of the sender, a notification per new message, marking read only for that person |
| `api/follows-api-test` | Follow requests and their notifications, accept and deny (without telling the requester), cancel, unfollow, messaging only after acceptance, profile name and About limits |
| `api/images-api-test` | Uploading, refusing anything that isn't an image, serving images, images in posts, profile photos, files landing in the uploads folder only |
| `api/hiring-method-api-test` | The listed hiring methods, the field being required, "Other" needing "Please specify", old `appliedThrough` values ignored |
| `api/story-api-test` | The optional written story: trimmed, line breaks kept, the 2,000-word limit counted correctly |
| `api/stories-api-test` | Posting anonymously, what other people see, the public stories feed without login, cheers, the seeded example stories (one made-up author each who can't log in, starting cheers, the old example account removed) |
| `api/cheers-api-test` | Cheering and taking it back: login required, once per user (even six at the same moment), cheeredByYou in the feed, search and public feed, adding to an example story's starting count, unknown and invalid post IDs |
| `api/contact-api-test` | The Contact box: login required, the email it sends (recipient, subject, the sender's name and account email as Reply-To, plain text), the 2,000-character limit, refused input. Emails are only saved to `.tmp/outbox`, never sent |
| `api/comments-api-test` | Comments: login required, writing (trimmed, line breaks kept, blank and over 1,000 characters refused, unknown post 404, no replies), the post's comment count, newest first with paging, liking once per user (even six at once), likedByYou per reader, taking a like back, unknown and invalid IDs, the story author's grouped notification (none for your own story), deleting only your own comment and the count dropping |
| `api/signup-api-test` | Signing up with an emailed code: no account or cookies before the code, the email (code in the subject, how long it works), only hashes stored, wrong and malformed codes, tries left, the right code (spaces ignored) logging in, a second sign-up for the same address not taking over, taken details, 5 wrong codes, the 60-second wait and new codes, codes expiring after 10 minutes and sign-ups after an hour, at most 5 codes per sign-up and 3 open sign-ups per address, one account when the code is sent twice at once |
| `api/google-api-test` | Signing in with Google: a first-time user gets a username suggestion and no account or cookies, the chosen username (rules, lowercased, taken) creates the account with the Google name and no password, signing in again logs straight in, a second sign-up for the same Google account doesn't make two, suggestions with digits and "user" in front, an email with a password account refused, unverified emails, expired tokens, tokens for another app and forged signatures refused |
| `ui/chat-ui-test` | Messages in the browser: tab title, unread badge, message grouping and order, staying scrolled to the bottom, a retried message arriving once, empty states, phone layout |
| `ui/notifications-ui-test` | The Notifications tab's unread count, message previews, read and unread states, an open chat clearing its notification, the empty state |
| `ui/images-ui-test` | The share form's image picker: previews, refused files (such as a PDF), removing a failed image, the upload spinner, the post showing its images in the feed |
| `ui/landing-ui-test` | The landing page for logged-out visitors: headline and wording (no hiring stats), background colours, header links to real sections, the footer's links, Contact taking visitors to the login page, the "Login required" box for visitors who press the cheers or "Read more", the Contact box and cheering for logged-in users |
| `ui/follows-ui-test` | The side menu at desktop, 1000px and phone widths, follow requests and the badge, Accept and Deny on a profile, profile states, the Edit profile form |
| `ui/hiring-method-ui-test` | The share form's single hiring method dropdown, its choices, "Please specify" appearing for Other |
| `ui/story-ui-test` | The "Your story" box, its live word count, refusing over 2,000 words with a clear message, "Read more" in the feed and, for visitors, the "Login required" box and its Log in |
| `ui/signup-ui-test` | Signing up in the browser: the "Check your email" step, the Code field (numbers, offered from the email, focused), the "Send a new code" countdown, a wrong code's message, the step surviving a reload, "Back to sign-up", pasted "123 456", the right code opening the feed logged in, phone width |
| `ui/explore-ui-test` | Finding people on Explore: People lists accounts, including someone who never posted and someone who only posted anonymously (but not the searcher), each linking to their profile, "@username", no match, and All showing the first 3 people above the stories with "See all people"; a refused search shows "No … match" and a failed one "We couldn't search just now", never the red error list |
| `ui/google-ui-test` | A first-time "Continue with Google" in the browser (Google's script replaced by a stand-in): "Choose your username" with the account's email and a suggestion, a taken username, Cancel, creating the account and landing on the feed, signing in again with no step, and the same step from the sign-up page |
| `ui/comments-ui-test` | Comments on a feed card: the count button, the empty state, Post waiting for text, a new comment at the top with its writer, the count going up, liking and unliking, everything lasting after a reload, and deleting your own comment after "Delete this comment?" |
| `production/production-test` | Production mode: security headers, gzip, caching of website files, the title, search description and link-preview tags, the preview image, robots.txt and sitemap.xml, sign-up with its emailed code, Secure cookies, the 413 size limit, the 429 sign-in limit and the Contact box's 5-a-day limit |

Other tools, run by hand:

- `perf/seed-volume.mjs` + `perf/load.mjs`: fill the test database with 1,000 users and launch-sized data, then
  measure response times and throughput. `perf/explain-explore.mjs` shows how PostgreSQL runs the Explore search.
- `deploy/traffic.mjs`: steady traffic through Caddy while `deploy/deploy.sh` runs, to prove deploys cause no
  failed requests. `deploy/docker-upload-test.mjs`: upload an image to a Docker container and fetch it back.

## Logs

- `logs/2026-12-01/`: the run after the readability changes (14 suites, 583 checks), plus the load-test results
  before and after the speed-ups.
- `logs/2026-12-02/`: the run of the current code (15 suites, 604 checks, all passed; see `summary.log`), and
  `deploy-and-docker-tests.log` (the Docker image, Caddy retry and CI/CD deploy tests).

Each suite prints one `PASS` or `FAIL` line per check, so a log reads as a list of what was verified.
