# GrowMore

A crowdfunding platform prototype. Creators post campaigns with a funding target
and deadline; backers browse and support them.

This file is the project's reference and working history. Claude Code loads it
automatically at the start of each session in this folder.

Last updated: 2026-09-14

---

## How to run it

Two servers must run at the same time. From the `GrowMore` folder:

```bash
npm run dev
```

Wait for **both** lines before opening the browser:

```
[api] GrowMore API listening on port 5000 [development]
[web] ➜  Local:   http://localhost:5173/
```

Then open **http://localhost:5173**.

### The two ports

| Port | What it is | Open in browser? |
|------|-----------|------------------|
| **5173** | The website (Vite + React) — this is the app | ✅ Yes |
| **5000** | The backend API (Express) — data only, no pages | ❌ No |

Port 5000 returns `{"success":false,"message":"Route not found: GET /"}` in a
browser. **That is correct behaviour, not an error** — it serves no web pages.
The website calls it behind the scenes through the proxy configured in
`growmore-client/vite.config.js`.

Both ports are needed because Vite is a separate build tool that recompiles JSX
and pushes changes into the browser the moment a file is saved. Two programs
cannot share one port.

### Demo logins

| Email | Password |
|-------|----------|
| `asha@example.com` | `GrowMore123` |
| `ravi@example.com` | `GrowMore123` |

Passwords must be 8+ characters with an uppercase letter, a lowercase letter,
and a number.

### Database

Local MongoDB 8.2 at `mongodb://127.0.0.1:27017/growmore`, running as an
auto-starting Windows service named `MongoDB`. Nothing to configure. If it ever
stops: `net start MongoDB`.

It runs **standalone, not as a replica set, so multi-document transactions are
not available.** Code that must update several documents together has to be
written around that — see how pledges do it below.

---

## Layout

```
GrowMore\
├── package.json          ← runs both servers (npm run dev)
├── growmore-server\      ← Express API, port 5000
└── growmore-client\      ← React website, port 5173
```

The two project folders are **siblings**, not nested. Commands using a relative
path like `--prefix growmore-server` only work from the `GrowMore` root.

---

## Backend

`growmore-server/src/`

| Folder | Purpose |
|--------|---------|
| `config/` | `env.js` reads and validates `.env`; `db.js` connects Mongoose |
| `models/` | Mongoose schemas — `user`, `campaign`, `pledge` |
| `routes/` | URL definitions, mounted under `/api/v1` |
| `controllers/` | What each route actually does |
| `validators/` | Input rules, checked before the controller runs |
| `middleware/` | Auth, errors, rate limiting, validation |
| `utils/` | `ApiError`, `asyncHandler`, JWT cookie helper |

Requests flow: **route → rate limit → validator → `protect` (if private) → controller → model → MongoDB**

### Endpoints

All prefixed with `/api/v1`.

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/health` | — | Status check, shows DB connection |
| POST | `/auth/register` | — | Create account |
| POST | `/auth/login` | — | Log in |
| POST | `/auth/logout` | ✅ | Clear session cookie |
| GET | `/auth/me` | ✅ | Current user profile |
| PATCH | `/auth/me` | ✅ | Update name / avatar |
| GET | `/campaigns` | ✅ | List campaigns; `?live=true` returns only those still open |
| GET | `/campaigns/:id` | ✅ | Single campaign, plus `viewer: { isOwner, hasBacked }` |
| PATCH | `/campaigns/:id/terminate` | ✅ | Cancel a campaign (startup owner only) |
| GET | `/campaigns/:id/pledges` | ✅ | 20 most recent pledges, newest first |
| POST | `/campaigns/:id/pledges` | ✅ | Pledge to a campaign — body `{ "amount": 500 }` |
| POST | `/startups` | ✅ | Register a startup (caller becomes owner) |
| GET | `/startups/mine` | ✅ | Startups the caller belongs to |
| GET | `/startups/:id` | ✅ | Profile, `liveCampaign`, `pastCampaigns`, `viewer.isOwner` |
| PATCH | `/startups/:id` | ✅ | Edit name / tagline / description (owner only) |
| POST | `/startups/:id/campaigns` | ✅ | Launch a campaign (owner only; one live at a time) |
| GET | `/insights` | ✅ | Market insights: industries and cities ranked by money raised |

Auth uses a JWT sent both as an httpOnly cookie and in the response body.
`protect` in `middleware/auth.middleware.js` accepts either. The token holds only
the user id — no role — and permissions are looked up on every request.

### Accounts and startups

**One login per person.** There is no "investor" or "startup" account type.
- A **User** is a person. `user.role` is only `user` or `admin` (platform staff).
- A **Startup** (`models/startup.model.js`) has a name, tagline, description,
  **industry** (chosen from the fixed list in `constants/industries.js`, which the
  client mirrors) and **location** (a city, tidied to Title Case on save so the
  insights group cleanly), plus a `members: [{ user, role }]` list. For now every
  startup has exactly one member, its `owner`; the list shape means team invites
  can be added later without a migration.
- Industry and location are **required for new startups**, but startups created
  before they existed have neither — read paths must cope and show "not set".
- A **Campaign** belongs to a startup (`campaign.startup`) and records who
  launched it (`campaign.createdBy`).
- What someone may do with a startup comes from membership, checked per request
  by `middleware/startup.middleware.js` (`loadStartup`, `requireStartupRole`).
  Queries that must match user *and* role on the same member use `$elemMatch`.
- Someone who backs campaigns and also runs a startup uses one account and moves
  between the two with the header switcher.

### Campaign model

`title`, `description`, `coverImageUrl`, `targetAmount`, `raisedAmount`,
`backersCount`, `minimumPledge`, `deadline` (must be a future date), `status`,
`startup`, `createdBy`.

**One live campaign per startup.** "Live" means `status: 'active'` **and** before
the deadline. Campaigns never close themselves, so an expired active campaign
does not block the next one. Launching while one is live returns 409.

Status is one of: `draft`, `active`, `successful`, `failed`, `cancelled` —
defaults to `active`.

Two computed fields, `percentFunded` and `daysLeft`, are calculated on read
rather than stored, so they can never drift out of date.

### Pledges

`models/pledge.model.js` — `campaign`, `backer`, `amount` (whole rupees), timestamps.
Logic lives in `controllers/pledge.controller.js`.

**Rules**
- Amount must be a whole number from ₹1 to ₹1,00,00,000
- The campaign must be `active` **and** before its deadline
- Nobody on the campaign's startup can back it (403)
- **A backer's first pledge must be at least the campaign's `minimumPledge`**;
  after that they can top up with any amount. "Already backed" comes from
  `user.backedCampaigns`, which `protect` has already loaded
- The same person can pledge repeatedly; they count once in `backersCount`
- Pledging past the target is allowed and stays open until the deadline
- **No money moves.** A pledge is a recorded commitment; there is no payment integration

**How it stays consistent without transactions**
1. The "still open?" check sits inside the `$inc` update filter, so checking and
   adding the money are one atomic step — a campaign can't be cancelled in between
2. The pledge record is saved; if that fails, the increment is reversed
3. The backer is added to `user.backedCampaigns` using a `$ne` filter, which only
   matches their first pledge — that's what makes `backersCount` count people,
   not pledges, even under simultaneous requests

Verified: five simultaneous pledges from one new backer added the full amount
and counted that backer exactly once, and the pledge records summed to
`raisedAmount`.

---

## Frontend

`growmore-client/src/`

- `pages/` — Landing, Login, Register, Dashboard, CampaignDetail, NewStartup,
  NewCampaign, StartupPage
- `components/` — Header, CampaignCard, StatusPill, ProtectedRoute
- `context/AuthContext.jsx` — holds the logged-in user and the startups they own
  (`startups`, `refreshStartups()`); calls `/auth/me` and `/startups/mine` on load
- `api/client.js` — wraps `fetch`, always sends cookies
- `assets/landing/` — hand-made SVG illustrations for the landing page (hero, one per
  "How it works" step, and the demo campaign's cover), in the site's green palette
- `components/AnimatedCards.jsx` — `FeatureCard` and `StepCard`, the landing-page
  cards that animate on hover using **Framer Motion** (`framer-motion`)

**Favicon:** `growmore-client/public/favicon.svg` for browser tabs and
`public/apple-touch-icon.png` (180×180, square corners) for phones, both linked from
`index.html`. The coin-and-sprout mark matches the landing hero illustration.

**Styling is plain CSS, split by page.** No Tailwind, Sass, CSS modules or CSS-in-JS.

| File | Styles |
|------|--------|
| `styles/global.css` | Shared: design tokens (`--brand`, `--border`, `--radius`, …), base elements, layout, buttons, cards, progress bars, status pills, forms, alerts and states |
| `components/Header.css`, `components/CampaignCard.css` | That component only |
| `pages/Landing.css`, `Dashboard.css`, `CampaignDetail.css`, `StartupPage.css`, `NewCampaign.css` | That page only |

Login, Register and NewStartup use only shared styles, so they have no file of their own.

Two rules keep this working:
- **`global.css` is imported in `main.jsx` before `App`**, and each page or component
  imports its own CSS last among its imports. Plain CSS is still global once bundled,
  so load order decides which of two equally specific rules wins — e.g. `.btn-create`
  in `Header.css` overriding the padding from `.btn` on phones.
- **A class used by one page goes in that page's file; a class used by two or more
  goes in `global.css`.**
Framer Motion is used only for the hover effects on the "What is GrowMore?" and
"How it works" cards; every other effect is an ordinary CSS transition.
Hover animations respect the device's "reduce motion" setting.

`Landing.jsx` is shown only to logged-out visitors (logged-in users are redirected
to `/dashboard`). Sections, top to bottom: hero, "What is GrowMore?", four-step
"How it works", an interactive pledge demo, "For creators / For backers", FAQ,
and a closing call to action. The copy lives in arrays at the top of the file.

The demo campaign ("Rooftop Garden for Sunrise School") runs entirely in the
browser — it calls no API and saves nothing.

**The landing copy describes real app rules** — pledge presets, repeat pledges
counting as one backer, creators not backing their own campaigns, pledging
staying open past the target until the deadline, no real money. If any of those
rules change, update the steps, demo and FAQ text to match. It deliberately has
no invented statistics or testimonials.

Routing is React Router. `ProtectedRoute` redirects to `/login` when signed out.

**Header** (`Header.jsx`): the logo on the left; on the right, **+ Create startup**,
then the switcher, then Log out. The switcher moves between *Personal* →
`/dashboard` and each owned startup → `/startups/:id`; which one is highlighted
comes from the current URL.

**Startup flow:** `/startups/new` (step 1: name, tagline, description) →
`/startups/:startupId/campaigns/new?onboarding=1` (step 2: goal, minimum
investment, end date; title and description pre-filled from the startup;
skippable) → the campaign page. `/startups/:id` shows the profile, live campaign
and past campaigns; owners can edit the profile and launch the next campaign.

**Investor dashboard** (`Dashboard.jsx` at `/dashboard`) shows one of two
sections at a time, chosen with tabs at the top:

- **Investment opportunities** — live campaigns only (`?live=true`), as cards
- **Market insights** — totals, the top 5 industries ranked by money raised (each
  with its strongest city and share of all funds), and the top cities

The choice lives in the URL (`/dashboard?view=insights`), so a refresh or a
shared link opens the same tab; left/right arrow keys switch tabs. Insights come
from `GET /insights`; if that call fails the opportunities still render.

`CampaignDetail.jsx` shows the pledge box to everyone except the startup's
owner. Before someone's first pledge it shows the minimum, hides preset amounts
(₹500 / ₹1,000 / ₹5,000) below it and offers the minimum as the first preset.
Closed campaigns show "no longer accepting pledges" instead of the form.

---

## Errors seen so far, and what they meant

| Error | Meaning | Fix |
|-------|---------|-----|
| `ECONNREFUSED` on `/api/...` in the Vite terminal | Backend not running — the request had nowhere to go | Start both servers |
| Site can't be reached on 5173 | Frontend not running | Start both servers |
| `Route not found: GET /` on port 5000 | Normal — the API has no web pages | Open 5173 instead |
| `ENOENT ... could not read package.json` | Command run from the wrong folder | `cd` to `GrowMore` first |
| `EADDRINUSE` | A server is already using that port | `Ctrl+C` the old one first |
| 401 errors in the browser console while logged out | Normal — the app checks `/auth/me` on every page load | Nothing to fix |
| `Cannot destructure property 'user' of 'useAuth(...)'` right after editing `AuthContext.jsx` | Hot reload swapped the auth context while the page was open | Refresh the browser |
| A `line-height` in CSS seems to do nothing | A `font: inherit` (or any `font` shorthand) later in the same rule resets line-height | Put `line-height` after `font` |
| Sizes look ~1.5× larger on screen than the CSS says | This laptop runs Windows at 150% display scaling | Divide on-screen pixels by 1.5 to get CSS pixels |

Every failure so far has been a server not running, **not** a bug in the code.
When something breaks, check which ports are listening before reading any code.

---

## Decisions made

- **Kept two ports.** Serving the React build from Express on a single port was
  tried and reverted — it loses instant-refresh-on-save, which matters more
  during development. Revisit only when deploying.
- **Added a root `package.json`** so one `npm run dev` starts both servers,
  making "forgot the second terminal" impossible.
- **Fixed `env.isProduction`**, which was read in two places but never defined.
  It had been silently disabling secure cookies and leaking stack traces.
- **Pledges are a separate collection**, not just a number on the campaign, so
  there is a record of who pledged what and when, and `raisedAmount` can be
  audited against it.
- **One account + startups (2026-09-12)** instead of separate investor and
  startup accounts: no duplicate emails, founders can't pledge to their own
  startup from a second account, and teams can be added later. Signup no longer
  asks for a role. The two old test campaigns were deleted when this landed.
- **CSS split per page (2026-09-14).** The single ~1,470-line `styles.css` became
  `styles/global.css` plus one file per page or component. Verified rule-for-rule
  (214 rules, same order within each file) and by comparing the computed styles of
  every element on 9 page states at desktop and phone width before and after:
  identical. Three unused rules were dropped (`.switcher-add`, `.section-head`,
  `.section-head p`).
- **Git version control (2026-09-14).** Local repository on `main`. Commits are made
  as Sarthak Mujumdar, set for this repository only (not the global git config). One
  `.gitignore` at the root keeps out `node_modules/`, `.env` secrets (`.env.example`
  is committed), build output and logs. No remote yet — nothing is pushed anywhere.

---

## Not done yet

- Campaigns never move to `successful` or `failed` on their own when the
  deadline passes — nothing runs on a schedule. They simply stop accepting pledges
- No "my pledges" page — `backedCampaigns` is filled in, but nothing displays it
- Startups have one owner only — no team members or invites yet
- No "equity offered" on campaigns yet (planned; pledge type still undecided)
- Two simultaneous "launch campaign" submits by one owner could both pass the
  one-live-campaign check (no transactions); the form disables its button while sending
- No automated tests in the repo
- No image upload — cover images are URLs only
