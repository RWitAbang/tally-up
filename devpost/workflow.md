---
doc: workflow
status: reference
---

# How Tally Up Works

Three diagrams covering the architecture, the sign-in flow, and the day-to-day loop. Written during `5-build` final review to document the app for submission. The first two reflect the Google Sheets rebuild now in progress (see `devpost/spec.md`); the last still describes the earlier Supabase build and will be redrawn once the remaining slices in `devpost/checklist.md` land — rewriting it now would document behavior (transaction logging, editing, deleting) that hasn't been rebuilt yet.

## The three pieces

![How Tally Up's three pieces connect](diagrams/architecture.svg)

GitHub Pages just serves static files — it never touches your data. Your browser runs all the logic: computing currency rules, validating input. Your own Google Sheet, in your own Drive, is the only place real data lives — one tab per account, plus a tab holding each account's bank name, type, currency, and personal/business category. Access is scoped to just that one Sheet (and the folder it was created in), never your whole Drive.

## Getting in

![Getting into Tally Up](diagrams/sign-in-flow.svg)

Every page load checks this browser tab for a still-valid cached Google token. If there's one, it's invisible — straight into the app. If not (a new tab, or the token's roughly hour-long life has passed), you get one tap to reconnect; the very first time ever, that also means picking or creating the Drive folder your Sheet lives in. From there it routes to Account Setup if you have zero accounts yet, or the Dashboard if you don't.

## The daily loop *(not yet rebuilt — still describes the old Supabase version)*

![Using Tally Up day to day](diagrams/daily-loop.svg)

Balances are never stored as a number the app computed — in the rebuilt version this becomes a live Google Sheets formula (previous row's balance + this row's amount) rather than the `starting_balance + inflows − outflows` recomputed in JavaScript that this diagram still shows. Adding, editing, or deleting a transaction will change rows directly in your Sheet once Slices 4–5 land. Export to Excel is cut for good — redundant once the backend already is a spreadsheet you can open directly.
