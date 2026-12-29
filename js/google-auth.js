// Replaces js/supabase-client.js + js/auth-guard.js. Handles getting an
// OAuth access token from Google, finding (or creating) the one Sheet Tally
// Up uses, and signing out.
import { GOOGLE_CLIENT_ID, GOOGLE_SCOPE, APP_TAG_KEY, APP_TAG_VALUE } from './google-client-config.js';

const SHEET_ID_CACHE_KEY = 'tallyUpSheetId';
const TOKEN_CACHE_KEY = 'tallyUpToken';

let tokenClient = null;
let currentToken = null;

function waitForGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve) => {
    const check = setInterval(() => {
      if (window.google?.accounts?.oauth2) {
        clearInterval(check);
        resolve();
      }
    }, 50);
  });
}

function getTokenClient() {
  if (!tokenClient) {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_SCOPE,
      callback: () => {}, // overridden per-call in requestToken()
    });
  }
  return tokenClient;
}

function cacheToken(accessToken, expiresInSeconds) {
  const expiresAt = Date.now() + (expiresInSeconds || 3600) * 1000 - 60_000; // 60s safety margin
  sessionStorage.setItem(TOKEN_CACHE_KEY, JSON.stringify({ accessToken, expiresAt }));
}

function getCachedToken() {
  const raw = sessionStorage.getItem(TOKEN_CACHE_KEY);
  if (!raw) return null;
  const { accessToken, expiresAt } = JSON.parse(raw);
  if (Date.now() >= expiresAt) {
    sessionStorage.removeItem(TOKEN_CACHE_KEY);
    return null;
  }
  return accessToken;
}

// Google only allows requestAccessToken() to open its popup in direct
// response to a user gesture (a click) — it cannot run invisibly on page
// load. interactive: true/false both still need that gesture; the
// difference is whether Google shows its own UI if nothing is cached.
export async function requestToken({ interactive }) {
  await waitForGis();
  const client = getTokenClient();
  return new Promise((resolve, reject) => {
    client.callback = (resp) => {
      if (resp.error) {
        reject(resp);
        return;
      }
      currentToken = resp.access_token;
      cacheToken(resp.access_token, Number(resp.expires_in));
      resolve(currentToken);
    };
    client.error_callback = (err) => reject(err);
    client.requestAccessToken(interactive ? {} : { prompt: '' });
  });
}

// A one-tap "Continue to Tally Up" prompt — the user gesture Google's popup
// requires. Shown only when there's no cached token for this tab.
function showReconnectPrompt() {
  return new Promise((resolve, reject) => {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';

    const box = document.createElement('div');
    box.className = 'confirm-box';

    const heading = document.createElement('p');
    heading.className = 'confirm-message';
    heading.textContent = "You're signed out of this tab. Tap to reconnect to your Google Sheet.";
    box.appendChild(heading);

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Continue to Tally Up';
    box.appendChild(button);

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    button.addEventListener('click', async () => {
      button.disabled = true;
      button.textContent = 'Connecting…';
      try {
        const token = await requestToken({ interactive: true });
        document.body.removeChild(overlay);
        resolve(token);
      } catch {
        document.body.removeChild(overlay);
        reject(new Error('reconnect failed'));
      }
    });
  });
}

// For protected pages: reuses this tab's cached token if it's still valid;
// otherwise asks for one tap to reconnect. Only sends to sign-in.html if
// that reconnect itself fails (e.g. access was revoked).
export async function requireToken() {
  const cached = getCachedToken();
  if (cached) return cached;

  try {
    return await showReconnectPrompt();
  } catch {
    window.location.href = 'sign-in.html';
    return null;
  }
}

function driveHeaders(token) {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

// Your name, straight from your Google account — nothing stored separately.
export async function getUserProfile(token) {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json(); // { name, given_name, family_name, picture, ... }
}

// Searches for the Sheet Tally Up tagged before. Returns its id, or null if
// none exists yet (first-ever sign-in).
export async function findTaggedSheet(token) {
  const cached = sessionStorage.getItem(SHEET_ID_CACHE_KEY);
  if (cached) return cached;

  const q = encodeURIComponent(
    `appProperties has { key='${APP_TAG_KEY}' and value='${APP_TAG_VALUE}' } and trashed=false`
  );
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`, {
    headers: driveHeaders(token),
  });
  if (!res.ok) throw new Error(`Drive search failed: ${res.status}`);
  const data = await res.json();
  const file = data.files?.[0];
  if (!file) return null;

  sessionStorage.setItem(SHEET_ID_CACHE_KEY, file.id);
  return file.id;
}

export function cacheSheetId(spreadsheetId) {
  sessionStorage.setItem(SHEET_ID_CACHE_KEY, spreadsheetId);
}

export async function signOut() {
  if (currentToken) {
    try {
      google.accounts.oauth2.revoke(currentToken, () => {});
    } catch {
      // best-effort; proceed to clear local state regardless
    }
  }
  currentToken = null;
  sessionStorage.removeItem(SHEET_ID_CACHE_KEY);
  sessionStorage.removeItem(TOKEN_CACHE_KEY);
  window.location.href = 'sign-in.html';
}
