---
doc: prd
status: approved
---

# Tally Up — Product Requirements

A phone-first expense tracker across multiple personal and business bank accounts, in Naira, Dollar, and Pound, backed by your own Google Sheet — for logging a transaction the instant it happens.
Source: `scope.md > The Core Loop`, `scope.md > What "Working" Looks Like`, `scope.md > The Unique Kernel`.

## The Core Journey

1. **First-ever sign-in.** You land on a sign-in screen and tap "Sign in with Google." Since Tally Up has never created a Sheet for you before, you're asked to pick (or create) the Google Drive folder it should live in. Tally Up creates a new Google Sheet there and tags it so it can find it again later.
2. **First open, zero accounts.** You land on account setup. You enter one account's details — Bank Name, Account Type, Currency, Personal or Business, Starting Balance (or import history from a workbook instead) — and save it. You're asked "add another account?" and loop through the same form for each one, until you say no.
3. **Setup complete.** You land on the Dashboard.
4. **Every later sign-in, on any device.** You tap "Sign in with Google," Tally Up automatically finds the same Sheet it created before — no folder-picking, no new Sheet — and you land directly on the Dashboard with your real data.
5. **Dashboard.** You see your overall Naira, Dollar, and Pound totals, then a Personal section and a Business section, each with its own currency subtotals and the accounts inside it. You can tap "Add Transaction," tap "Add Account," or tap any account row. A "Sign Out" option is also here.
6. **Logging a transaction.** You tap "Add Transaction," pick the account, then choose expense or inflow, confirm or change the date (defaults to today), add a short description, and enter the amount. You submit. That transaction becomes a new row in your actual Google Sheet; the account's balance updates immediately and the entry appears at the top of that account's history. The dashboard totals reflect it too.
7. **Viewing an account.** You tap an account row from the dashboard and land on that account's page: current balance at the top, full transaction history below, newest first.
8. **Fixing a mistake.** You tap a transaction in the history and get Edit and Delete options. Editing updates the balance to match the corrected amount; deleting removes the entry and the balance recalculates.

## Screens and Layout

- **Sign In** — "Sign in with Google" button. Inline error on failure ("couldn't sign in, try again").
- **Folder Picker** — shown only on a first-ever sign-in (no Sheet found yet). Google's own picker; choose or create the destination Drive folder.
- **Account Setup** — reached automatically on first open (zero accounts), and reachable any time afterward via "Add Account" on the Dashboard. One account per pass: Bank Name, Account Type, Currency, Personal/Business, Starting Balance (or import), then "add another account?"
- **Dashboard** — the home screen on every visit after setup. Overall currency totals at top, then Personal and Business sections, each with its own subtotals + accounts. "Add Transaction," "Add Account," and "Sign Out."
- **Account Detail** — reached by tapping an account row. Current balance at top, full transaction history below (newest first), with search, an expense/inflow filter, and multi-select delete.
- **Add/Edit Transaction** — reached via "Add Transaction" (pick account first) or by tapping an existing transaction (pre-filled, with Delete also available). Fields: expense/inflow, date, description, amount.
- **Import Multiple Accounts** — a separate screen from the Dashboard for bringing in a whole workbook (one sheet per account) at once.

Cut from the prior version: **Account Settings** — with Name, Email, and Password all now handled by Google Sign-In directly, there was nothing left for a settings screen to do.

## Look and Feel

Minimal and classy, with one signature accent — carried forward unchanged from the built app; see `spec.md > Look and Feel` for the full palette, typography, and icon direction. Not revisited in this round since it's unaffected by the backend change.

## Features and Behavior

### Identity and Sign-In
- Sign in with Google — there is no separate password; your Google account is your identity. Inline error on a failed sign-in attempt.
- Your name, wherever Tally Up greets you, comes directly from your Google account's profile — nothing is collected or stored separately.
- **First-ever sign-in only:** no Sheet exists yet, so you're asked to pick or create the Google Drive folder it should be saved in; Tally Up then creates a new Google Sheet there and tags it so it can recognize it as "the" Tally Up sheet later. Uses Google's per-file/per-folder access model — Tally Up only ever has permission to that one Sheet (and the one folder you picked it into), never your whole Drive.
- **Every later sign-in, on any device:** Tally Up automatically finds that same tagged Sheet — no folder-picking, no new Sheet — straight to the Dashboard with your real data. This matches how the Supabase-backed version behaved (any device, same data), just without a database in between.
- **Starting over with a new workbook:** not a button inside Tally Up for this POC. Revoke Tally Up's access to the Sheet via Google's own account/Drive permissions, then sign in again — since Tally Up can no longer find the old Sheet, it runs the first-ever flow again (pick a folder, create a fresh Sheet).
- Sign Out is available directly on the Dashboard.

### Account Setup
- Fields per account: Bank Name, Account Number (optional), Account Type (savings, current, domiciliary, utility card, or domiciliary card), Currency (Naira, Dollar, or Pound), Personal or Business, Starting Balance (optional, defaults to 0).
- One account at a time, looping with "add another account?" until declined.
- Available on first open (forced, until at least one account exists) and afterward on demand via "Add Account" on the Dashboard.
- Account details can be edited after creation — Bank Name, Account Number, Account Type, Currency, Personal/Business, and Starting Balance are all editable later.
- Account Type decides which currencies are selectable (Savings/Current/Utility Card → Naira-only; Domiciliary/Domiciliary Card → Dollar/Pound-only). Changing Account Type to one that doesn't support the current currency auto-switches it.
- **Starting Balance and Currency each lock (disabled, with an explanatory hint) once the account has any transactions** — changing either afterward would silently reinterpret every balance already calculated from it. This applies the same way whether transactions were entered by hand or brought in through an import — an imported account's currency locks as soon as the import completes, since that's the moment transactions exist.
- **Importing history from a spreadsheet** — on Add Account, instead of entering a Starting Balance by hand, download a fixed template, fill in past transactions and an opening balance, and upload it; the app parses it, shows a preview, and uses it to seed the new account. Writes into the Google Sheet instead of Supabase, otherwise unchanged.
- **Importing several accounts at once** — a separate "Import Multiple Accounts" screen. One workbook, one sheet per account, reusing the same template; before anything is created, a review screen shows one editable card per parsed sheet — Bank Name (pre-filled from the tab name), Account Number, Account Type, Currency, and Personal/Business — so each account's details (including currency) are set correctly as part of creating it, not changed afterward. Confirmed: the learner's real existing workbook (Date, Description, a signed Amount — negative for debit, positive for credit — running Balance) already matches the template's column shape, so bringing the real 9 accounts in is close to a direct upload.

### Dashboard
- Overall totals per currency (₦, $, £), summed across every account regardless of personal/business.
- Personal section: its own per-currency subtotals, and the list of personal accounts.
- Business section: its own per-currency subtotals, and the list of business accounts.
- Each account row shows: account name, account type, account number (if set), currency, and current balance.
- "Add Transaction," "Add Account," and "Sign Out," always available.

### Account Detail
- Account type and account number (if set) shown just below the bank name.
- Current balance at the top.
- Full transaction history below, newest first, paginated 10 per page past that.
- Tapping a transaction opens Edit/Delete.
- Search (description or amount) and a type filter (expense/inflow), both on top of pagination.
- Multi-select delete with a short undo window.

### Add / Edit / Delete Transaction
- Add: pick the account (pre-selected if arriving from that account's page), choose expense or inflow, set the date (defaults to today, editable), enter a description, enter an amount, submit.
- On submit: writes a new row into the Google Sheet; the account balance updates immediately, the entry appears at the top of history, dashboard totals reflect it. Lands back on that account's page.
- Edit: same fields, pre-filled; saving recalculates the account balance.
- Delete: removes the row; the balance recalculates as if it never happened.

## States and Boundaries

- **First-ever sign-in** — no Sheet found yet: the folder-picker step runs before anything else.
- **Google sign-in failure** — inline error, same convention as the old password-failure case.
- **First use (within a Sheet)** — zero accounts: Account Setup runs automatically, looping until declined.
- **Empty transaction history** — reads "no transactions yet" instead of a blank space.
- **Missing or zero amount** — inline error, "please enter an amount," blocks submission.
- **Normal use** — Dashboard totals always equal the sum of each account's starting balance plus its logged transactions.
- **Returning visit, any device** — Tally Up auto-finds the same Sheet; accounts, balances, and history are exactly as left.

## Product Decisions

- Use the Google account's own name for greetings — chosen over collecting a separate profile name, since Google already provides it and a second copy would just drift out of sync.
- Tally Up creates the Sheet itself on first sign-in, rather than asking the learner to create one and point the app at it — simpler first run, and still satisfies "only this one file" access via Google's per-file permission model.
- The destination folder is chosen once, via Google's own picker, not fixed or guessed — keeps the Sheet exactly where the learner wants it in their Drive.
- The existing Sheet is auto-discovered on every later sign-in, on any device — chosen over device-local storage, so behavior matches the old Supabase-backed version where any device saw the same data.
- Account Settings is cut entirely — with password, email, and name editing all gone (each is now Google's job), there was nothing left for it to do. Sign Out moved to live directly on the Dashboard.
- "Start fresh with a new workbook" is handled via Google's own revoke-access settings rather than a new in-app screen — free, no build, for something expected to be rare.
- Currency is set as part of creating an account (including per-account, during the multi-account import review) and locks once transactions exist — unchanged rule, now explicitly confirmed to also cover the import case.

## What We're Building

- Sign in with Google; first-ever sign-in also picks/creates a Drive folder and creates the Sheet there; every later sign-in auto-finds it.
- Greeting and any displayed name pulled directly from the Google account — no separate profile screen or data.
- Account setup: looped one-at-a-time add-account flow (Bank Name, Account Type, Currency, Personal/Business, Starting Balance or import).
- "Add Account" available any time from the Dashboard.
- Editing an existing account's details, with Starting Balance and Currency locking once real transactions exist.
- Import via template on Add Account (single account), writing into the Sheet.
- Import Multiple Accounts (one workbook, one sheet per account) with a per-account review screen (name, type, currency, personal/business) before anything is created.
- Dashboard with overall + Personal + Business currency totals (₦, $, £), grouped account lists, Add Transaction / Add Account / Sign Out.
- Account Detail: balance + full transaction history, search, type filter, multi-select delete with undo.
- Add, edit, delete a transaction, with the account balance always recalculating.
- Missing-amount validation and an empty-history state.
- Visual direction per `spec.md > Look and Feel` (minimal, one signature accent) — carried forward unchanged.

## Deferred From the POC

- An in-app "start fresh with a new Sheet" button — handled via Google's own revoke-access settings instead, for now.
- Reading an arbitrary existing workbook exactly as-is, in any column layout — still technically true (import only reads the app's own template shape); the learner's real workbook happens to already match that shape closely enough to bring in directly, but a differently-shaped workbook still wouldn't parse.
- Investments, backup/alternate access beyond phone, self-service profile setup for other users — carried forward from `scope.md > Later`, out of scope for this POC.

## Possible Later Enhancements

- An in-app "start fresh with a new workbook" action, if revoking access via Google's own settings turns out to be used often or feels too hidden.
- Letting someone else use Tally Up with their own Google Sheet — naturally cheaper now, since each person's data already lives in their own Google account rather than a shared database.

## Non-Goals

- No currency conversion or cross-currency combined totals — Naira, Dollar, and Pound always stay separate.
- No multi-user accounts or sharing in this PoC.
- No general-purpose import of arbitrary spreadsheet formats — only the app's own template shape is read (it happens to already match the learner's real workbook).
- No Supabase, and no custom password/email management of any kind — identity is entirely Google's.
- No Export to Excel feature and no separate backup feature — the live data already lives in a real Google Sheet, and Google's own Version History covers backup.

## Open Questions

None outstanding — resolved during this revision.
