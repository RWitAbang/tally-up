// Shared fetch() helpers for the Sheets API v4 and Drive API v3 — plain REST
// calls with a Bearer token, no Google client library needed for these.
import { APP_TAG_KEY, APP_TAG_VALUE } from './google-client-config.js';

function headers(token) {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

async function handle(res, what) {
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${what} failed: ${res.status} ${body}`);
  }
  return res.json();
}

// Creates a new Google Sheet directly inside the given Drive folder, tagged
// so findTaggedSheet() (js/google-auth.js) can find it again later.
export async function driveCreateSheet({ token, name, folderId }) {
  const res = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.spreadsheet',
      parents: [folderId],
      appProperties: { [APP_TAG_KEY]: APP_TAG_VALUE },
    }),
  });
  const data = await handle(res, 'Drive file create');
  return data.id; // this is also the spreadsheetId for the Sheets API
}

// Used to check for tab-name collisions before creating a new account tab.
export async function sheetsGetTabTitles(spreadsheetId, token) {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`,
    { headers: headers(token) }
  );
  const data = await handle(res, 'Sheets get');
  return new Set((data.sheets || []).map((s) => s.properties.title));
}

// deleteDimension needs the tab's numeric sheetId, not its title.
export async function sheetsGetSheetId(spreadsheetId, tabName, token) {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
    { headers: headers(token) }
  );
  const data = await handle(res, 'Sheets get');
  const sheet = (data.sheets || []).find((s) => s.properties.title === tabName);
  if (!sheet) throw new Error(`tab not found: ${tabName}`);
  return sheet.properties.sheetId;
}

export async function sheetsBatchUpdate(spreadsheetId, requests, token) {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    { method: 'POST', headers: headers(token), body: JSON.stringify({ requests }) }
  );
  return handle(res, 'Sheets batchUpdate');
}

export async function sheetsValuesGet(spreadsheetId, range, token) {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}`,
    { headers: headers(token) }
  );
  const data = await handle(res, 'Sheets values.get');
  return data.values || [];
}

// valueRenderOption 'UNFORMATTED_VALUE' returns real numbers (e.g. a formula
// cell's computed result as a JS number) instead of a display string that
// might contain thousands-separator commas.
export async function sheetsValuesBatchGet(spreadsheetId, ranges, token, valueRenderOption = 'FORMATTED_VALUE') {
  const q = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${q}&valueRenderOption=${valueRenderOption}`,
    { headers: headers(token) }
  );
  const data = await handle(res, 'Sheets values.batchGet');
  return data.valueRanges || [];
}

// valueInputOption defaults to USER_ENTERED so a string like "=B1*2" is
// evaluated as a real formula. Pass 'RAW' for rows with no formulas (account
// metadata, opening balances) so Sheets doesn't "helpfully" reinterpret a
// leading-zero account number as a number, or a date string into its own
// date type.
export async function sheetsValuesAppend(spreadsheetId, range, values, token, valueInputOption = 'USER_ENTERED') {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=${valueInputOption}`,
    { method: 'POST', headers: headers(token), body: JSON.stringify({ values }) }
  );
  return handle(res, 'Sheets values.append');
}

export async function sheetsValuesUpdate(spreadsheetId, range, values, token, valueInputOption = 'USER_ENTERED') {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=${valueInputOption}`,
    { method: 'PUT', headers: headers(token), body: JSON.stringify({ values }) }
  );
  return handle(res, 'Sheets values.update');
}
