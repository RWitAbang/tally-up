---
doc: google-cloud-explained
status: reference
---

# Google Cloud, Explained Simply

This is the part of the rebuild that had nothing to do with writing code — it's the paperwork you did on Google's side so Tally Up is *allowed* to talk to your Google account at all. Here's what each piece actually is, in plain language, and what we specifically did for Tally Up.

## The one big idea

Every time Tally Up wants to read or write your Google Sheet, it has to prove two things to Google:

1. **"I am Tally Up"** — a little ID tag it shows Google.
2. **"And I'm only allowed to touch this one Sheet, nothing else in your Drive"** — a specific, narrow permission, not a master key.

Everything below is just the setup that makes those two proofs possible.

## The pieces, one at a time

**A Google Cloud "project"** is just a named folder that holds all of Tally Up's settings in Google's system — not your code, not your data, just configuration. Think of it like a labeled drawer: "everything about Tally Up's Google permissions goes here."

**APIs** (Sheets API, Drive API) are the specific "doors" inside Google that Tally Up is allowed to knock on — one door for reading/writing spreadsheet cells, one door for creating/finding files in Drive. Enabling an API just means "this project is allowed to use this door at all"; it doesn't by itself grant access to any particular file.

**The OAuth consent screen** is the actual screen you see when signing in — "Tally Up wants to access your Google Drive." It has a **Testing** / **Production** setting. We kept it in **Testing**, which means:
- Only people on a specific "test users" list can sign in (we added your email).
- Google never has to formally review the app — fine for something only you use.
- Production mode exists for apps meant for the public, which would need Google's review first.

**An OAuth Client ID** is Tally Up's actual "name tag" — a long string that says "this request is from Tally Up." On its own, a Client ID proves *who's asking*, not *where from*. That's why it's paired with:

**Authorized JavaScript origins** — the real security boundary. This is a short list of exact website addresses (`http://localhost:8765`, and later your GitHub Pages URL) that are allowed to use this Client ID. Even with the Client ID in hand, a request from any other address is refused. This is why it's safe for the Client ID to sit in plain sight in the code — the origin list is what actually protects it, the same way your front door key is useless to someone who doesn't know your address.

**An API key** is a simpler credential, used only by the folder-picker popup (a separate little Google tool, not the Sheets/Drive APIs themselves). It gets the same kind of protection — restricted to specific website addresses, and further restricted to only work with the Picker API, nothing else.

**Scopes** are the specific permissions actually requested when you sign in:
- `drive.file` — Tally Up can only see files *it created* or files *you explicitly picked* through its folder picker. It cannot browse or read anything else in your Drive, ever.
- `userinfo.profile` — just your name and photo, the same basic info any app shows when it says "Signed in as ___." Added later, purely so the dashboard could greet you by name.

None of these four things (Client ID, API key, the scopes, the origin list) are secret. The Client ID and API key are more like a username than a password — anyone could see them in the code, but without a request actually coming from an authorized address, they're useless.

## What we actually did, in order

1. Created a new Google Cloud project named "Tally Up."
2. Enabled the **Google Sheets API** and **Google Drive API** for it.
3. Set up the OAuth consent screen as **External** / **Testing**, and added your Gmail address as a test user.
4. Created an **OAuth Client ID** (Web application type), with `http://localhost:8765` added as an authorized origin — later we added the GitHub Pages URL too, once it existed.
5. Created a separate **API key** for the Picker widget, restricted to that same website address and to the Picker API only.
6. Pasted both values into `js/google-client-config.js` in the code.

## The hiccups we actually hit (and what they meant)

- **You found a "Client Secret" too, and didn't need it.** That's for apps with their own server that talks to Google behind the scenes. Tally Up runs entirely in the browser, so only the Client ID matters — the secret can be ignored.
- **"Ineligible accounts not added" when adding yourself as a test user.** Not a real problem — the project's owner already has access automatically, so Google blocks you from redundantly adding yourself.
- **A sign-in loop, with a console error about "Cross-Origin-Opener-Policy."** This was real: Google's sign-in popup can only open in direct response to a click, and our local server wasn't sending a header Chrome needs to allow that. Fixed in `.claude/no-cache-server.py`.
- **A passkey/Bluetooth sign-in screen that failed.** Google tried its newest sign-in method first (a passkey on a paired device), which doesn't exist in this sandboxed browser. Clicking "Try another way" let you pick a normal sign-in method instead.
- **"Access blocked: origin_mismatch" right after adding the GitHub Pages URL.** Google's authorized-origins list can take a few minutes to actually take effect after you save it — not a mistake, just a delay to expect.

## Where this lives in the code

All of it is in one file: [`js/google-client-config.js`](../js/google-client-config.js). If you ever need to start over with a new Google Cloud project, that's the only file you'd need to update.
