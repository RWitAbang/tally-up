---
doc: project-summary
status: reference
---

# Tally Up

A phone-first expense tracker for someone who already knows how to track money — they've done it for years in an Excel workbook — but wants logging a transaction to take seconds instead of becoming a backlog.

**Currently being rebuilt** so the spreadsheet itself is the backend — see **Where things stand** below before trusting the feature list.

## The problem it solves

Before Tally Up, tracking meant opening an Excel workbook with one sheet per bank account, and that only worked from a computer. Missing a few days meant a backlog that felt like a chore to catch up on. Keeping tracked totals matching what the bank actually shows is genuinely satisfying — and falling behind on that is genuinely uncomfortable. Tally Up exists to make that match effortless, from a phone, in the moment a transaction happens. The first version used a hidden database for this and went unused for two months — the data felt out of the learner's control, even though they built it. This rebuild puts a real Google Sheet, in the learner's own Drive, at the center instead.

## Who it's for

Built for one person tracking multiple personal and business bank accounts, in more than one currency (Naira, Dollar, Pound). Sign-in is your own Google account — no separate password, no public sign-up page.

## How it works

Three pieces, each doing one job:

- **GitHub Pages** hosts the files and serves them to a browser. It never touches your data.
- **Your browser** runs everything — the logic, the validation. Nothing runs on a server.
- **A Google Sheet, in your own Drive,** is the only place real data lives: your accounts and your transactions, in a tab per account, readable and editable directly in Google Sheets any time. Access is scoped to just that one Sheet (and the folder you picked it into), never your whole Drive.

Running balances are never computed and stored by the app — they're live Google Sheets formulas, the same way a running-balance column in a hand-kept spreadsheet already works.

## The core loop

Open the app, pick an account, choose expense or inflow, enter an amount and a short description, submit. The date defaults to today. The balance updates immediately (a live Sheets formula), and the entry appears in that account's history right away.

## Where things stand

This is a from-scratch rebuild of the backend (Supabase → a real Google Sheet), not a finished app — see `devpost/checklist.md` for exactly which slices are done. Built and verified so far:

- Sign in with your Google account; first-ever sign-in picks or creates a Drive folder and creates your Sheet there; every later sign-in finds it automatically.
- Adding accounts one at a time — personal or business, Naira/Dollar/Pound, with the currency-by-account-type rule (Domiciliary and Domiciliary Card are Dollar/Pound-only, everything else Naira-only) — each creating its own real tab in your Sheet plus a row in a `_Tally Accounts` tab.
- A basic dashboard listing those accounts, greeting you by your real Google first name.

Not yet rebuilt (was working in the Supabase version, coming back slice by slice): real dashboard totals, logging/editing/deleting transactions, editing an account's own details, and bringing in a whole existing workbook at once.

**Cut for good**, superseded by Google Sign-In and the Sheet itself: the Account Settings screen (password/email/name management), Export to Excel (redundant once the backend already is a spreadsheet), and a custom backup feature (Google Sheets' own Version History covers it).

## Deliberately left for later

Some things came up while planning this rebuild and were written down rather than built, because they'd add real complexity or risk for a proof of concept: letting someone else use Tally Up with their own Sheet, an in-app "start fresh with a new Sheet" button (handled via Google's own revoke-access settings for now), archiving an account instead of deleting it, reconciling against what the bank shows, monthly summaries, and spending categories. The full reasoning for each is in `devpost/scope.md`.

## Where things live

- **Live app:** [rwitabang.github.io/tally-up](https://rwitabang.github.io/tally-up/)
- **Code and history:** [github.com/RWitAbang/tally-up](https://github.com/RWitAbang/tally-up)
- **Build log:** `devpost/checklist.md` — every slice and every round of review, in the order it happened
- **Planning docs:** `devpost/scope.md`, `devpost/prd.md`, `devpost/spec.md`
- **How it works, visually:** `devpost/workflow.md` (architecture and sign-in are current; the day-to-day loop still describes the old build until the remaining slices land)
- **Google Cloud setup, explained simply:** `devpost/google-cloud-explained.md`
- **How to actually use this version:** `devpost/how-to-use-tally-up-v2.md`
