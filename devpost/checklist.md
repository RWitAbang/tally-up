---
doc: checklist
status: approved
---

# Build Checklist

Build mode: learn

## Slices

- [x] **1. Prove the foundation: sign in with Google, create your Sheet, prove the connection**
  Becomes usable: You can open the app (locally and once deployed to GitHub Pages), sign in with your Google account, pick a destination folder, and see proof that a dummy row — with a real Sheets formula — was written into a brand-new Google Sheet and read back correctly. Reloading the page doesn't ask you to sign in again.
  Why now: Google Identity Services, the Sheets API, the Drive API, and the Picker widget are all unfamiliar, and everything else gets built on top of them. The spec's own plan is to prove this chain with a throwaway test before any real screen depends on it — bad news here is cheap; bad news three slices in is not. This also covers bootstrapping: removing the old Supabase client files, setting up the Google Cloud project (OAuth Client ID, API key, Sheets/Drive APIs enabled), and switching deployment from Netlify to GitHub Pages.
  PRD ref: n/a (infrastructure step named directly in `spec.md > Decisions and Open Issues`, the "one genuine uncertainty" paragraph)
  Spec ref: `spec.md > Stack`, `spec.md > Where It Runs and How Someone Tries It`, `spec.md > Components > Google Auth & Sheet Locator`, `spec.md > Components > Sign In`, `spec.md > Components > First Setup`, `spec.md > Data Model`, `spec.md > External Services and Dependencies`
  Build: Remove `js/supabase-client.js` and the old `js/auth-guard.js`. Add `js/google-client-config.js` (OAuth Client ID + Picker API key), `js/google-auth.js` (token acquisition, Sheet locator, sign out), `js/sheets-api.js` (shared fetch helpers). Build the real `sign-in.html`/`js/sign-in.js` and `first-setup.html`/`js/first-setup.js` (Picker-based folder choice, Sheet creation tagged via `appProperties`, `_Tally Accounts` header row created). Build a throwaway `index.html` that, once past both, inserts a dummy row with a formula into a test tab and displays it back on screen. Remove the Netlify-specific pieces and enable GitHub Pages for this repo.
  Verify (mechanical): Open the app locally, sign in, pick a folder, confirm the dummy row and its computed formula value appear on screen. Open the actual Google Sheet directly and confirm the row and tab are really there. Reload the page and confirm no visible sign-in prompt reappears. Repeat the same check against the deployed GitHub Pages URL. Check the browser console for errors.
  Learner check: On your phone, open the app, sign in with Google, pick a folder, and see the proof message appear — then open that same Google Sheet directly in the Sheets app and see the row sitting there.
  Commit: `Replace Supabase with Google Sign-In + Sheets/Drive APIs; prove the connection end to end`

- [x] **2. Add your real accounts and see them listed**
  Becomes usable: Real routing (no session → sign in; no Sheet yet → first setup; signed in with zero accounts → account setup; accounts exist → dashboard), and you can add accounts one at a time and see them listed.
  Why now: Multi-account, multi-currency handling is the unique kernel — it needs to exist before any transaction can reference an account, and this is the first point where "your data, in your own Sheet" becomes actually provable rather than just a dummy row.
  PRD ref: `prd.md > Account Setup`, `prd.md > Screens and Layout > Account Setup`, `prd.md > Every later sign-in, on any device`
  Spec ref: `spec.md > Components > Account Setup`, `spec.md > Data Model > _Tally Accounts tab`, `spec.md > The Core Journey Through the System` (steps 4-6)
  Build: Replace the throwaway `index.html` with real routing per `spec.md`'s journey. Wire `setup.html`/`js/setup.js`'s add-path to build the unique Tab Name (Bank Name + Account Type, numeric suffix on collision), create that tab via `spreadsheets.batchUpdate`, write its header + opening-balance row, and append a row to `_Tally Accounts`. Build a minimal `dashboard.html`/`js/dashboard.js` that lists every account with an "Add Account" button.
  Verify (mechanical): Add 2-3 test accounts across both currencies and categories. Open the Google Sheet directly and confirm each account got its own correctly-named tab, a row in `_Tally Accounts`, and the right opening-balance value. Reload and confirm it routes straight to the dashboard (setup does not repeat).
  Learner check: Add your real bank accounts on your phone, one at a time, and watch them appear both in the app's list and as new tabs in your actual Google Sheet.
  Commit: `Add account setup flow writing to Google Sheets, with basic dashboard listing`

- [x] **3. See your real totals at a glance**
  Becomes usable: The actual "at a glance" dashboard — overall totals plus Personal and Business sections, each broken out by currency.
  Why now: This is the screen you'll look at most, and it's the direct descendant of the one thing the old version never got right for you.
  PRD ref: `prd.md > Dashboard`
  Spec ref: `spec.md > Components > Dashboard`, `spec.md > Data Model` (computed balance via formulas)
  Build: Extend `js/dashboard.js` to read `_Tally Accounts` in full (one call) and the current (last-row) Balance of every account tab (one batched call), compute overall + Personal + Business totals per currency in JavaScript, and group the account rows under their section.
  Verify (mechanical): Using your test accounts' known starting balances, hand-calculate the expected overall and section totals, then compare against what renders.
  Learner check: Check the dashboard's totals against your own quick mental sum of the test accounts.
  Commit: `Compute dashboard totals from the Sheet, grouped by currency and personal/business`

- [x] **4. Log a transaction and watch your real Google Sheet update**
  Becomes usable: The core loop this whole rebuild exists for — log an expense or inflow and see it reflected immediately, both in the app and in the actual spreadsheet.
  Why now: This is the single behavior the kernel is built around; everything before this slice was setup for it.
  PRD ref: `prd.md > Logging a transaction`, `prd.md > Add / Edit / Delete Transaction` (add path), `prd.md > States and Boundaries`
  Spec ref: `spec.md > Components > Add / Edit / Delete Transaction` (add path), `spec.md > Components > Account Detail`, `spec.md > Data Model` (per-account tab), `spec.md > Important Failure Modes`
  Build: Build `transaction.html`/`js/transaction.js` in add-only mode: pick the account, expense/inflow, date (defaults today, editable), description, amount — inline error blocking submission on a missing or zero amount. On submit, `spreadsheets.values.append` a new row with a Balance formula referencing the row above. Build `account.html`/`js/account.js`: current (last-row) balance at top, full history newest-first, "no transactions yet" when empty.
  Verify (mechanical): Log an inflow and an expense against a test account; confirm the account balance and dashboard totals update correctly. Open the Google Sheet directly and confirm the new rows and their formulas are there. Try submitting with an empty and a zero amount; confirm both are blocked. Open a freshly created account with no transactions and confirm "no transactions yet."
  Learner check: Log a real transaction from your phone, then open your actual Google Sheet and watch the row — with its formula — already sitting there.
  Commit: `Add transaction logging writing directly to the Sheet, with account detail view`

- [x] **5. Fix a mistake: edit or delete a transaction**
  Becomes usable: Tapping a past transaction lets you correct or remove it, with every balance below it catching up automatically.
  Why now: Mistakes are inevitable in a fast-entry tool, and this is the first real test that the formula-based balance actually behaves correctly under edits and deletes, not just appends.
  PRD ref: `prd.md > Add / Edit / Delete Transaction`, `prd.md > Account Detail` (multi-select delete with undo)
  Spec ref: `spec.md > Components > Add / Edit / Delete Transaction` (edit/delete path, formula repair)
  Build: Extend `transaction.html`/`js/transaction.js` to handle an edit/delete mode: pre-fill the form with the existing entry, show Delete. Edit calls `values.update` on that row's Date/Description/Amount only. Extend `account.html`/`js/account.js` with Select mode: multi-select transactions, Delete removes them from the in-memory list immediately and shows an Undo banner; only once the undo window elapses (or another delete starts) does the real deletion run — `spreadsheets.batchUpdate`'s `deleteDimension` for each selected row (descending row order, one batchUpdate call), followed by rewriting every surviving row's Balance formula (`=D{row-1}+C{row}`) so the chain never references a deleted cell.
  Verify (mechanical): Edit an existing test transaction's amount and confirm the account balance recalculates correctly. Select and delete two test transactions, let the undo window elapse, and confirm every surviving row shows the correct running balance with no `#REF!` errors anywhere in the sheet. Select and delete a transaction, then tap Undo before the window elapses, and confirm the Sheet was never touched.
  Learner check: Tap a transaction you logged, change its amount, save, and confirm the balance is right — then select a couple of test transactions, delete them, try Undo once, then let a real delete go through and open the Sheet directly to confirm nothing broke below it.
  Commit: `Add transaction editing and structural deletion`

- [x] **6. Fix a mistake in an account's own details**
  Becomes usable: Correcting a mistyped bank name, currency, category, or starting balance after an account already exists.
  Why now: The smaller, lower-risk half of "editable after creation," built once the transaction edit/delete pattern already exists to reuse — and it's the first place a Bank Name edit needs to actually rename the underlying Sheet tab.
  PRD ref: `prd.md > Account Setup`
  Spec ref: `spec.md > Components > Account Setup` (edit mode)
  Build: Extend `setup.html`/`js/setup.js` to handle an edit mode: pre-fill with that account's current `_Tally Accounts` row, update it on save. If Bank Name or Account Type changed, rename the underlying tab via `batchUpdate`'s `updateSheetProperties` (re-running the naming/collision rule). Starting Balance and Currency stay locked once the tab has any transaction rows beyond the opening-balance row.
  Verify (mechanical): Edit a test account's bank name and category; confirm the underlying tab is renamed correctly, the `_Tally Accounts` row updates, and nothing in that account's transaction history is disturbed.
  Learner check: Edit one of your test accounts' details and confirm both the dashboard and the actual tab name in your Sheet update correctly.
  Commit: `Add account editing, including live tab renaming`

- [x] **7. Bring your real workbook in**
  Becomes usable: Your actual years-long Excel habit, brought into the new Sheet — the real payoff of this rebuild, since your real workbook already matches the import's column shape.
  Why now: Last, because it reads/writes through every piece built so far (tab creation, metadata rows, formula-based balances); building it earlier would mean importing against incomplete plumbing.
  PRD ref: `prd.md > Account Setup` (Importing history, Importing several accounts at once)
  Spec ref: `spec.md > Components > Account Setup` (Import History), `spec.md > Stack` (SheetJS)
  Build: Carry over `js/import-transactions.js`'s parsing (single-account template) and `js/import-accounts.js`'s multi-account workbook parsing + review screen unchanged, retargeting both to write their result via the new tab-creation/metadata-row path from Slice 2 instead of Supabase inserts.
  Verify (mechanical): Import a single account via template; confirm its tab, opening balance, and transactions land correctly with working formulas. Then import your real multi-tab workbook through Import Multiple Accounts; confirm every account comes in with the right name, type, currency, and category, and that each tab's Balance column correctly matches the running balance from your original file.
  Learner check: Import your real workbook and compare the resulting balances against what you know them to actually be.
  Commit: `Add spreadsheet import (single and multi-account), writing into the live Sheet`

## Hands-on Checkpoints

- [ ] Early usable behavior explored — after Slice 2, once you can add your real accounts and see them listed
- [ ] Final kick-the-tires exploration and feedback completed

## Final Review

- [ ] Final review complete — feedback resolved and learner confirms ready to ship

## Code Tour and App Map

- [ ] Learning activity complete — guided route, focused alternative, prior practice connected, or brief recap
- [ ] Optional edit and transfer reflection addressed — offered/declined/already covered/not applicable as appropriate
- [ ] `devpost/app-map.html` generated from finished code, checked, and shown, including a project-grounded practice to reuse

## Revisions

- **Slice 1:** The spec assumed a fully silent, automatic token refresh on every page load (`requestAccessToken({prompt: ''})` with no user action). Live testing showed Google's library blocks that call unless it runs in direct response to a click — it cannot run invisibly on page load, full stop. Fix: cache the access token itself in `sessionStorage` with its expiry. Within one browser tab, navigation stays fully invisible; a new tab or an expired token (~1hr) shows one "Continue to Tally Up" tap before continuing. Discussed with the learner and agreed before building. See `spec.md > Google Auth & Sheet Locator > Revised: Staying Signed In`.
- **Slice 5:** The spec assumed deleting a transaction row (`deleteDimension`) would leave every other formula intact ("every formula below it automatically shift to reference the correct new row above"). Live testing proved this wrong: the row that shifts up into the deleted row's old position had its Balance formula directly reference that now-gone cell, producing a real `#REF!` error, not a graceful shift. Fix: after any structural delete, re-write every surviving transaction row's Balance formula from scratch (`=D{row-1}+C{row}` for every row), so the chain is always correct regardless of which row(s) were removed. Internal correction — the user-visible behavior (balances are correct after a delete) is unchanged, so no discussion was needed. See `spec.md > Add / Edit / Delete Transaction`.
- **Slice 5 (scope):** The learner asked to keep the PRD's original "multi-select delete with a short undo window" rather than the checklist's narrower single-transaction delete. Built as originally speced in `prd.md > Account Detail`: select several transactions, delete removes them from view immediately and defers the real Sheet write for a few seconds behind an Undo banner (clicking Undo just restores the in-memory list — no Sheet call happens until the window elapses).

