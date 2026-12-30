---
doc: spec
status: approved
---

# Tally Up — Technical Spec

## How This Works, In Plain Language

Tally Up is still a website, not an installed app — plain HTML, CSS, and JavaScript, no framework, no build step, every file readable top to bottom.

The real change: there's no database anymore. Instead, all your accounts and transactions live directly in **a Google Sheet in your own Google Drive** — a real spreadsheet file you can open in the Google Sheets app any time. Every page of the website talks to that Sheet through Google's own Sheets and Drive APIs, the same way it used to talk to Supabase — except now what it's reading and writing is literally your spreadsheet, not a database standing in for one.

You sign in with your Google account instead of a separate email/password. The very first time ever, since there's no Sheet yet, you pick (or create) the Drive folder it should live in, and Tally Up creates it there. Every time after that, on any device, Tally Up automatically finds that same Sheet again — no picking, no new Sheet. Access is scoped so Tally Up only ever has permission to that one Sheet and that one folder, never your whole Drive.

Each account gets its own tab in the Sheet (just like your current workbook habit), holding its transaction history with a running Balance column built from real spreadsheet formulas — not a number Tally Up calculates and writes in, but the Sheet doing what spreadsheets already do. A separate tab holds each account's details (type, currency, personal/business) that don't fit naturally into a transaction ledger.

The website's files are hosted on **GitHub Pages**, straight from the same repo, with no separate hosting account to manage.

## The Core Journey Through the System

PRD ref: `prd.md > The Core Journey`.

1. **You open the URL.** `index.html` asks Google (silently, no visible prompt) for a fresh access token. If that fails, you're sent to `sign-in.html`.
2. **First-ever sign-in:** you tap "Sign in with Google" → Google's consent screen asks you to approve the `drive.file` permission (access only to files Tally Up creates or you explicitly pick) → on approval, Tally Up searches your Drive (via the Drive API) for a Sheet it tagged before. None found → `first-setup.html`.
3. **First-setup:** Google's Picker widget opens; you pick or create a destination folder. Tally Up creates a new Google Sheet there (tagged with a hidden `appProperties` marker so it can find it again), and creates the `_Tally Accounts` tab with its header row.
4. **Zero accounts yet** → `setup.html` (`prd.md > Account Setup`). You fill in one account's details (or import history instead) → Tally Up creates a new tab for it, writes its opening-balance row, and adds a row to `_Tally Accounts`. Loops on "add another?" until declined.
5. **Setup complete** → `dashboard.html`.
6. **Every later sign-in, any device:** the Drive search in step 2 finds the existing tagged Sheet immediately — straight to the Dashboard, no folder-picking, no new Sheet (`prd.md > Every later sign-in`).
7. **Dashboard loads** (`prd.md > Dashboard`) → one call reads `_Tally Accounts` for every account's details, one batched call reads each account tab's current (formula-computed) Balance → totals computed in JavaScript, grouped by currency and Personal/Business, same as before.
8. **You tap "Add Transaction"** → `transaction.html`, pick the account, expense/inflow, date, description, amount, submit → Tally Up appends a new row to that account's tab, with a formula in the Balance cell referencing the row above. You land back on that account's page, balance already updated.
9. **You tap an account row** → `account.html?account=<tab name>` → fetches that tab's full range, shows current (last row's) Balance at top and history newest-first, with search/filter/pagination exactly as before.
10. **You tap a transaction** → `transaction.html`, pre-filled, Edit/Delete. Edit updates that row's cells (the formula below it recalculates on its own). Delete structurally removes the row (not just clears it), so every formula below shifts to reference the correct new row above.
11. **You tap "Edit" on an account** → `setup.html?account=<tab name>`, pre-filled, updates its row in `_Tally Accounts`. Renaming Bank Name renames the underlying tab to match (via the same Bank Name + Account Type naming rule). Starting Balance and Currency still lock once the account has any transactions.
12. **Sign Out** (from the Dashboard) → revokes the Google access token and clears the cached Sheet reference for this browser tab.

## Stack

- **HTML, CSS, vanilla JavaScript** — unchanged from before; no framework, no build step. Still the right fit: the app's complexity hasn't grown, only its backend changed.
- **Google Identity Services (GIS)** — [docs](https://developers.google.com/identity/gsi/web) — loaded via `<script src="https://accounts.google.com/gsi/client">`. Used for `google.accounts.oauth2.initTokenClient()`, which handles sign-in and issues a short-lived OAuth access token with the `drive.file` scope. Chosen over the older, deprecated Google Sign-In library because GIS is Google's current standard. *Verify early in the build (this spec's one open uncertainty):* that `drive.file` alone is sufficient for the Sheets API calls below, and that requesting a fresh token silently on each page load behaves the way this spec assumes (stays signed-in-feeling, without a visible prompt, as long as the browser's Google session is still active).
- **Google API Client Library, Picker module only** — [docs](https://developers.google.com/drive/picker) — loaded via `<script src="https://apis.google.com/js/api.js">` then `gapi.load('picker', ...)`. Used only for the one-time folder picker; not used for any other API call.
- **Google Sheets API v4** — [docs](https://developers.google.com/sheets/api) — called directly with `fetch()` and a `Bearer` token, no client library. `spreadsheets.create` is not used directly (the Sheet is created via the Drive API instead, so it can be placed in the picked folder in one step); `spreadsheets.batchUpdate` (add/rename/delete tabs), `spreadsheets.values.get` / `.append` / `.update` / `batchGet` for reading and writing rows.
- **Google Drive API v3** — [docs](https://developers.google.com/drive/api/guide) — `files.create` (creates the Sheet, directly inside the picked folder, tagged with `appProperties`), `files.list` (finds the tagged Sheet again on later sign-ins).
- **GitHub Pages** — [docs](https://docs.github.com/en/pages) — static hosting straight from the project's existing GitHub repo. Chosen over continuing with Netlify specifically to remove the platform-specific "Visitor access" setting that nearly blocked the deployed app before; one fewer separate account to manage.
- **Google Fonts, Phosphor Icons** — unchanged from before (Fredoka, Nunito; Phosphor fill-style icons).
- **SheetJS (`xlsx`)** — unchanged; still used client-side to parse an uploaded workbook for import. What changes is only where the parsed result gets written afterward (the Google Sheet, not Supabase).

## Where It Runs and How Someone Tries It

- **Runtime:** any modern mobile or desktop browser. No install.
- **Environment needed to build/run:** a free Google Cloud project with the **Google Sheets API** and **Google Drive API** enabled; an **OAuth 2.0 Client ID** (Web application type) with both `http://localhost:8765` (local dev) and the GitHub Pages URL registered as Authorized JavaScript origins; an **API key** for the Picker widget, restricted to the same origins. All placed in `js/google-client-config.js`.
- **Deployment:** push to the GitHub repo's default branch → enable GitHub Pages in the repo's Settings (Pages → deploy from branch) → GitHub serves it at `https://<username>.github.io/<repo>/`.
- **How to try it:** open the GitHub Pages URL, sign in with Google, approve access, pick a folder on first run, then add an account and log a transaction — then open the same Google Sheet directly in Google Sheets and see it there.

## Look and Feel

Unchanged from the built app — see the palette, typography, and icon direction already established: minimal and classy with one signature accent (raspberry for primary actions, sky blue for totals/balances and hover states, sage/raspberry for inflow/expense amounts), Fredoka for headings, Nunito for body and amounts, Phosphor fill icons. Not revisited in this revision since it's unaffected by the backend change.

## Components

### Google Auth & Sheet Locator
`js/google-auth.js` — replaces the old Supabase client + session guard. On every protected page load: checks `sessionStorage` for a still-valid cached access token for this tab; if found, uses it with no visible UI at all. If not (new tab, or the token's ~1hr lifetime passed), shows a one-tap "Continue to Tally Up" prompt — the user gesture Google's popup requires — and caches the resulting token (with its expiry) on success. Only redirects to `sign-in.html` if that reconnect itself fails (e.g. access was revoked). See **Revised: Staying Signed In** for why. Once a token exists, checks `sessionStorage` for an already-known spreadsheet ID (cached for this browser tab's session only); if absent, searches the Drive API for a file carrying Tally Up's `appProperties` tag, caches its ID if found, or signals "no Sheet yet" if not (routing to `first-setup.html`). Also exposes Sign Out (revokes the token via GIS, clears both cached values).

#### Revised: Staying Signed In
The original plan assumed a silent, fully invisible token refresh on every page load (`requestAccessToken({prompt: ''})`). Slice 1's live test showed this doesn't work: Google's library only allows that call in direct response to a click — calling it automatically on page load is blocked by the browser, every time, regardless of whether the user is still signed into Google. The revised, verified behavior: cache the access token itself (not just the spreadsheet ID) in `sessionStorage` alongside its expiry. Within one continuous browser tab, this is fully invisible — no re-prompting between screens. A new tab, or a tab left open past the token's ~1 hour lifetime, shows a single "Continue to Tally Up" tap (not a password, not a full re-consent in the common case) before continuing. This is a product-visible change from the original plan, agreed with the learner before building it.

### Sign In
`sign-in.html` / `js/sign-in.js` — PRD ref: `prd.md > Identity and Sign-In`. "Sign in with Google" button, calls GIS's interactive consent flow requesting the `drive.file` scope. On success, hands off to the Google Auth & Sheet Locator's existing-Sheet check. On failure or if the user cancels the consent screen, shows a plain inline error ("couldn't sign in, try again").

### First Setup (Folder Picker + Sheet Creation)
`first-setup.html` / `js/first-setup.js` — PRD ref: `prd.md > Identity and Sign-In`. Shown only when no tagged Sheet is found. Loads the Picker widget scoped to folder selection (including "create new folder" within the picker); on a folder being chosen, calls the Drive API to create a new Spreadsheet file directly inside it, tagged with a distinguishing `appProperties` value, then calls the Sheets API to add the `_Tally Accounts` tab with its header row. Redirects into `setup.html` (zero accounts yet).

### Account Setup (also handles Account Edit)
`setup.html` / `js/setup.js` — PRD ref: `prd.md > Account Setup`. Same two modes as before (no `?account=` param = add; `?account=<tab name>` = edit), same fields. On add: builds the unique Tab Name (Bank Name + Account Type, numeric suffix only on an actual collision), creates that tab via `spreadsheets.batchUpdate`, writes its header row and opening-balance row (Date/blank, Description "Starting Balance", Amount blank, Balance = the literal starting balance — nothing to add it to yet), and appends a row to `_Tally Accounts`. On edit: updates that account's row in `_Tally Accounts`; if Bank Name or Account Type changed, renames the underlying tab to match (`batchUpdate`'s `updateSheetProperties`). Starting Balance and Currency still lock once the account's tab has any transaction rows beyond the opening-balance row. Import History (single account) and Import Multiple Accounts: unchanged parsing logic (`js/import-transactions.js`, SheetJS), now writing their result into new tabs the same way manual Account Setup does.

### Dashboard
`dashboard.html` / `js/dashboard.js` — PRD ref: `prd.md > Dashboard`. One `values.get` call reads `_Tally Accounts` in full; one `values.batchGet` call reads just the last row of every account tab's Balance column (not full history — the Dashboard only needs current balances). Totals computed in JavaScript exactly as before (overall + Personal + Business, per currency).

### Account Detail
`account.html` / `js/account.js` — PRD ref: `prd.md > Account Detail`. Reads `?account=<tab name>` from the URL, fetches that tab's full range (`values.get`), treats row 1 as header, row 2 as the opening-balance marker, and the rest as transactions. Renders newest-first (reversed in JavaScript — the Sheet itself stays oldest-to-newest, top to bottom, matching a normal ledger if opened directly). Search, type filter, pagination, and multi-select delete all unchanged, operating on the fetched rows in JavaScript as before.

### Add / Edit / Delete Transaction
`transaction.html` / `js/transaction.js` — PRD ref: `prd.md > Add / Edit / Delete Transaction`. Add: writes Date/Description/Amount with `valueInputOption=RAW` (so the date stays literal text and the amount stays a plain number), then a separate call writes the Balance cell as a formula string like `=D14+C15`, with `valueInputOption=USER_ENTERED` so Sheets evaluates it. Edit: `values.update` on that row's Date/Description/Amount cells only — editing values in place never disturbs any formula, so the Balance column is untouched.

#### Revised: Deleting a transaction
The original plan assumed `spreadsheets.batchUpdate`'s `deleteDimension` request (a structural row delete, not just clearing cell contents) would let every formula below the deleted row automatically shift to reference the correct new row above. Live testing against the real Sheet disproved this: the row that shifts up into the deleted row's old position has a Balance formula that directly referenced the now-deleted cell, which Google Sheets turns into `#REF!` rather than re-pointing. The fix: after the structural delete(s), re-write every surviving transaction row's Balance formula from scratch, as `=D{row-1}+C{row}` for each row from 3 to the last — correct regardless of how many rows were removed or where.

Multi-select, per `prd.md > Account Detail`: selecting several transactions and tapping Delete removes them from the in-memory list and re-renders immediately (balance and dashboard totals recompute as if they were already gone), and shows an Undo banner with a few seconds on the clock. Tapping Undo during that window only restores the in-memory list — no Sheet call has happened yet, so there is nothing to reverse there. Once the window elapses (or another delete begins), the real deletion runs: one `batchUpdate` call carrying one `deleteDimension` request per selected row, in descending row order (so each row number is still valid when its request runs), followed by the formula-repair pass above.

## Data Model

Everything lives in one Google Sheet, in two kinds of tabs:

**`_Tally Accounts`** (one visible tab, one row per account)
| column | notes |
|---|---|
| Tab Name | the account's actual tab name in this Sheet — Bank Name + Account Type (e.g. "GT Current"), with a numeric suffix appended only if that exact combination still collides with another account |
| Bank Name | as typed/edited by the learner — may differ from the Tab Name if a suffix was needed |
| Account Number | optional |
| Account Type | savings / current / domiciliary / utility_card / domiciliary_card — constrains Currency, same rule as before |
| Currency | NGN / USD / GBP |
| Category | personal / business |

**One tab per account** (e.g. "GT Current")
| column | notes |
|---|---|
| Date | row 2 only: the account's creation date |
| Description | row 2: literally "Starting Balance"; row 3+: the transaction's description |
| Amount | row 2: blank; row 3+: signed amount (negative = expense, positive = inflow) |
| Balance | row 2: the literal starting balance value; row 3+: a formula, previous row's Balance + this row's Amount |

**Where data lives, how it updates, what survives navigation:**
- Everything lives in the one Google Sheet. No page keeps its own copy of account or transaction data — every page fetches fresh on load.
- **Balance is never computed by the app.** It's a live Sheets formula, recalculated by Google Sheets itself whenever any row above it changes — the direct continuation of the learner's own existing "running balance" column habit, just automated.
- `sessionStorage` (cleared when the tab closes) caches two things: the discovered spreadsheet's ID (to avoid repeating the Drive search on every page navigation within one visit) and the current Google access token with its expiry (see **Revised: Staying Signed In**). Neither is ever used to decide *which* Sheet is "yours" across a new sign-in on a new device; that's always re-confirmed via the Drive search described in **Google Auth & Sheet Locator**.

## File Structure

```
tally-up/
├── index.html              # checks for a valid Google session + existing Sheet, routes accordingly
├── sign-in.html            # "Sign in with Google"
├── first-setup.html        # folder picker + Sheet creation (first-ever sign-in only)
├── setup.html              # account add AND edit (reads ?account= to switch mode)
├── dashboard.html          # totals + Personal/Business sections
├── account.html            # one account's balance + history (?account=<tab name>)
├── transaction.html        # add/edit a transaction (?account=&transaction=)
├── import-accounts.html    # one workbook, one sheet per account
├── 404.html                # GitHub Pages' fallback for any unmatched route
├── manifest.json           # home-screen install: name, icons, standalone display
├── icons/                  # app icon at 512/192/180(apple)/32(favicon)
├── css/
│   └── style.css           # palette, Fredoka/Nunito, layout — unchanged
├── js/
│   ├── google-client-config.js # OAuth Client ID + Picker API key (public, origin-restricted)
│   ├── google-auth.js          # token acquisition, Sheet locator, sign out
│   ├── sheets-api.js            # shared fetch() helpers for Sheets/Drive REST calls
│   ├── sign-in.js
│   ├── first-setup.js           # Picker + Sheet/metadata-tab creation
│   ├── setup.js                  # account add AND edit; tab naming/renaming; starting_balance/currency locking
│   ├── import-transactions.js   # per-sheet template parsing (unchanged), now writes via sheets-api.js
│   ├── import-accounts.js       # multi-account workbook import: review cards, bulk tab creation
│   ├── account-currency-rules.js # shared account_type ↔ currency constraint
│   ├── load-xlsx.js             # lazy-loads SheetJS only when Export/Import is actually used
│   ├── dashboard.js
│   ├── account.js                # pagination, search, type filter, multi-select delete with undo
│   ├── transaction.js            # append/update/structural delete, formula-aware
│   └── account-types.js          # shared account_type → display label map
└── devpost/                 # Devpost learning workspace
```

## External Services and Dependencies

**Google Identity Services** — [docs](https://developers.google.com/identity/gsi/web)
- `google.accounts.oauth2.initTokenClient({ client_id, scope: 'https://www.googleapis.com/auth/drive.file', callback })`, then `.requestAccessToken({ prompt: '' })` for a silent re-auth, or no `prompt` override for the first, interactive consent.
- No cost, no rate limit beyond Google's general API quotas.

**Google Sheets API v4** — [docs](https://developers.google.com/sheets/api)
- `spreadsheets.batchUpdate` — add/rename/delete a tab; structural row delete.
- `spreadsheets.values.get` / `.batchGet` / `.append` / `.update` — read/write rows, with `valueInputOption=USER_ENTERED` for formula cells.
- Free for this volume of use; Google's general API quotas (far beyond personal use) apply.

**Google Drive API v3** — [docs](https://developers.google.com/drive/api/guide)
- `files.create` (with `parents` and `appProperties`) — creates the Sheet inside the picked folder, tagged.
- `files.list` with a `q` filter on `appProperties` — finds the tagged Sheet again on later sign-ins.
- Same free quota as above.

**Google Picker API** — [docs](https://developers.google.com/drive/picker) — folder-selection UI only, used once per account (first-ever sign-in). Requires the API key above.

**GitHub Pages** — [docs](https://docs.github.com/en/pages) — free static hosting from the existing repo; no separate account.

**Google Fonts, Phosphor Icons, SheetJS** — unchanged from before; see prior version of this document for links (all still free, no key needed).

## Important Failure Modes

- **Google sign-in fails or is cancelled** → plain inline error ("couldn't sign in, try again") (`prd.md > States and Boundaries`).
- **Silent token re-acquisition fails** (e.g. access was revoked elsewhere, or the browser blocks the silent request) → falls back to the visible Sign In screen requiring an explicit tap, rather than silently failing or looping.
- **A Sheets/Drive API request is slow or fails** (weak connection) → same loading-spinner / "couldn't load — try again" pattern as before.
- **Submitting a transaction with no amount or 0** → inline error, blocked (unchanged).
- **A freshly created account with no transactions yet** → "no transactions yet" (unchanged).
- **An uploaded import workbook is malformed or empty** → unchanged: rows skipped and listed with a reason; a file with no starting-balance row is rejected before anything imports.
- **Two accounts would produce the same Tab Name** → numeric suffix appended automatically, extending if still colliding.

## What Was Simplified and Why

- **Plain `fetch()` calls to the Sheets/Drive REST APIs instead of the full Google API JS Client Library** — keeps the stack close to what was already chosen (plain JS, minimal dependencies); only the Picker widget needs its own loader, since there's no REST-only equivalent for a visual folder browser.
- **Access token re-requested silently on every page load instead of a stored, refreshable session** — this is the practical equivalent of Supabase's persistent session within Google's own OAuth model, without building custom token-refresh logic.
- **Running balance as live Sheets formulas instead of app-computed values** — removes an entire class of "did every row get rewritten correctly" bugs; Sheets' own recalculation handles it, and it keeps the ledger genuinely spreadsheet-native if opened directly.
- **One `_Tally Accounts` metadata tab instead of a separate service or hidden storage** — the Sheet remains the only store; no second system to keep in sync.
- **No server-side proxy** — every call goes straight from the browser to Google's APIs using the signed-in user's own token, the same direct-from-browser model Supabase's anon-key-plus-RLS approach already used.

## Decisions and Open Issues

- **Google Sheets as the backend, replacing Supabase** — the learner's own call, driven by wanting the real data under their own visible control (`scope.md > The Unique Kernel`).
- **GitHub Pages over continuing with Netlify** — removes the platform-specific "Visitor access" setting that nearly blocked access to the deployed app before, and ties hosting directly to the repo already in use.
- **`drive.file` OAuth scope** — chosen so Tally Up only ever has access to the one Sheet and the one picked folder, never the learner's whole Drive, directly serving the same "it's really mine" concern as the backend choice itself.
- **Visual Google Picker over a typed folder name** — learner's choice; removes any ambiguity for a step that only happens once, at the cost of one extra small library.
- **`_Tally Accounts` tab kept visible, not hidden** — learner's choice; simplicity over tidiness.
- **Running balance as live Sheets formulas, not app-computed values** — learner's choice; keeps the ledger genuinely auditable by hand, matching the learner's existing spreadsheet habit.
- **"Start fresh with a new Sheet" handled via Google's own revoke-access settings, not a new in-app screen** — per `prd.md > Deferred From the POC`.

**One genuine uncertainty, and how it resolved:** the learner was unfamiliar with all of Google Identity Services, the Sheets API, the Drive API, and the Picker widget as a group — a different unfamiliar stack than last time's Supabase/Netlify, but the same kind of risk. The Slice 1 throwaway test (sign in, pick a folder, create a test Sheet, write a dummy row with a formula, read it back) passed cleanly — `drive.file` scope is sufficient for every call this spec plans to make. But reloading the page to check "does it still feel signed in" surfaced a real finding: Google's token client (`requestAccessToken()`) can only open its popup in direct response to a user gesture — it is blocked by the browser if called automatically on page load, even with `prompt: ''`. Fully invisible, automatic re-authentication on every page load is not possible with this library; that assumption in the original spec was wrong. See **Revised: Staying Signed In** below for how the build adapted.

**Carried over from `prd.md > Open Questions`:** none remaining.
