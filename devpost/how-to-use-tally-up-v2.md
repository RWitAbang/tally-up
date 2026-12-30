---
doc: how-to-use-tally-up-v2
status: reference
---

# Using Tally Up v2 (the Google Sheets version)

A practical checklist, not a feature list — kept up to date as more of the rebuild lands. Live app: **https://rwitabang.github.io/tally-up/**

## The very first time ever

- [ ] Open the link above.
- [ ] Tap **Sign in with Google**, and choose your own Google account.
- [ ] You'll likely see a screen saying "Google hasn't verified this app" — that's expected (the app is in Testing mode, since it's just for you). Tap **Advanced**, then **Go to Tally Up (unsafe)**. This warning exists for every app in Testing mode, not a sign anything is wrong.
- [ ] Approve the permission screen (it asks for access to files Tally Up creates — not your whole Drive).
- [ ] Choose or create the Google Drive folder where your Tally Up Sheet should live. This happens exactly once, ever.
- [ ] You'll land on **Add an Account** automatically, since you have none yet.

## Adding each of your real accounts

- [ ] Fill in Bank Name, Account Number (optional), Account Type, Currency, and whether it's Personal or Business.
- [ ] Enter a Starting Balance (today's actual balance for that account), or leave it at 0.
- [ ] Tap **Save Account**.
- [ ] Tap **Add another account** and repeat for every account you track — or **Done! — go to Dashboard** once you're finished for now.
- [ ] Open your actual Google Sheet (Drive or the Sheets app) and confirm: a new tab appears for each account, named like "GT Current," plus a row for it in the `_Tally Accounts` tab.

A couple of rules worth knowing going in:
- Domiciliary and Domiciliary Card accounts can only be Dollar or Pound; everything else is Naira-only.
- You can add more accounts any time later from the Dashboard's **Add Account** button — this isn't just a first-run thing.

## Every time after that

- [ ] Open the link. If this browser tab still remembers you (same tab, same sitting), you'll land straight on the Dashboard — no tap needed.
- [ ] If it's a new tab, or it's been a while, you'll see a **Continue to Tally Up** button. One tap — not your password — and you're back in.
- [ ] The Dashboard lists your accounts. Tap **Add Account** any time to add another.

## What's not built yet (as of this writing)

This is a rebuild in progress — check `devpost/checklist.md` for the current slice-by-slice status. Not yet usable:
- Logging, viewing, editing, or deleting transactions
- Real totals on the Dashboard (currently just lists accounts, no balances or sums)
- Editing an existing account's details
- Bringing in your whole existing Excel workbook at once

Until those land, the Google Sheet itself is still the source of truth — you can open it directly and edit it by hand exactly as before; Tally Up will simply read whatever's there once the rest of the rebuild catches up.

## If something looks wrong

- **Stuck signing in, or it keeps looping back to the sign-in screen:** try a hard refresh. If it keeps happening after that, it may be the Google Cloud setup (see `devpost/google-cloud-explained.md`) rather than the app itself.
- **"Access blocked" or "origin_mismatch" right after any Google Cloud Console change:** wait a few minutes — Google's settings can take a little time to take effect.
- **Want to start over with a totally fresh Sheet:** go to [myaccount.google.com/permissions](https://myaccount.google.com/permissions), find Tally Up, and remove its access. Signing in again will treat it as a first-ever sign-in and create a new Sheet.
