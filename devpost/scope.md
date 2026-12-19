---
doc: scope
status: approved
---

# Tally Up

A phone-first face over your own Google Sheet — so logging a transaction updates the real spreadsheet you already trust, instantly, both ways.

## The Unique Kernel
Not a database wearing a nice UI — the spreadsheet *is* the backend. Tally Up reads and writes live to your own Google Sheet, so the data never leaves your control: you can always just open Sheets directly and see exactly what's there, the same file, no export, no sync lag. That's the thing Mint got wrong, and the thing the first version of Tally Up got wrong too — even though you built it, it felt "out of my control" because the real data lived somewhere else (Supabase), with the spreadsheet only ever a one-way export out of it.

## Who It's For
You — same as before: 7 personal and 2 business bank accounts, more than one currency. You built a full version of this already and stopped using it after about two months, even with a phone shortcut set up, because the data wasn't really yours — it lived in a database you couldn't see or touch directly. You're still attached to the spreadsheet itself and want it to stay the thing you can open, trust, and hand-edit if you ever need to.

## The Core Loop
Open Tally Up, pick an account, choose expense or inflow, enter the amount and a short description, submit. That transaction is now a real row in your actual Google Sheet — the same file you could open directly in the Sheets app on your phone right now and see it sitting there. The balance updates instantly either way you look at it.

## Why This Matters to the Learner
In your words: "I think it was mainly the data ownership." Even though you built Tally Up yourself, it felt out of your control because the spreadsheet was never the real source of truth. This version fixes that at the root instead of adding more UI around the same problem.

## What "Working" Looks Like
You log an expense in Tally Up, then open Google Sheets on your phone (or anywhere) and see that exact row already there. That's the proof — not a export button, not a sync status message, just the same data, live, in the file that's actually yours.

## The POC Boundary
- Google Sheets as the live backend: Tally Up reads and writes directly to one Google Sheet (a real file in your own Drive), one tab per account, mirroring the structure you already use
- Sign in with Google — replaces the old separate login entirely; access to the app is access to your own Google account
- Add accounts — creates a new tab in the Sheet, same as before
- Import via template — download a template, fill it in, upload; transactions append into that account's tab (new or existing). Same capability you already have, now writing into the Google Sheet instead of Supabase. Confirmed: your real workbook's columns (Date, Description, signed Amount — negative for debit, positive for credit — running Balance) already match this shape, so bringing your real 9 accounts in is close to a direct upload, not a reformat into something different. Used both to bring your real existing accounts in at the start and for any bulk add later
- Multi-account (personal/business) and multi-currency (Naira, Dollar, Pound) dashboard — same real need as before, now reading live off the Sheet
- Log a transaction: account, expense/inflow, date, description, amount — writes directly to that account's tab as a new row
- Per-account view: current balance and transaction history, read directly from the Sheet
- Fast, phone-first, low friction

## Later
- Letting someone else use Tally Up with their own Google Sheet — naturally cheaper now than the old self-service sign-up idea, since each person's data already lives in their own Google account rather than a shared database; still not needed for this POC
- Optimizing the logging flow itself (fewer taps/screens) — real feedback, but secondary: the root cause was ownership, not step count
- Investments: treasury bills, fixed deposits, stocks
- Archive an account instead of deleting it
- Reconcile against the bank — enter the balance your banking app shows and see the difference
- Monthly summary — total in, total out, net per account per month
- Categories or tags for spending summaries

## Explicitly Cut
- Export to Excel — redundant now; the live data already lives in a real Google Sheet, so there's nothing to export out of anything
- A separate backup feature — Google Sheets' own built-in version history (File → Version History, in your own Drive) already covers this; nothing to build
- Supabase as the data store, plus its own sign-up/sign-in and account settings (password, email changes) — replaced entirely by Google Sheets + signing in with Google; there's no separate password or email to manage anymore
