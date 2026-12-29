// SLICE 1 THROWAWAY: proves the full Google sign-in → Sheet → formula chain
// works before any real screen depends on it. Replaced in Slice 2 by real
// routing (zero accounts → setup.html; accounts exist → dashboard.html).
import { requireToken, findTaggedSheet } from './google-auth.js';
import { sheetsBatchUpdate, sheetsValuesGet, sheetsValuesUpdate } from './sheets-api.js';

const statusEl = document.getElementById('status');
const TEST_SHEET_TITLE = '_Test';

const token = await requireToken();
if (token) {
  const spreadsheetId = await findTaggedSheet(token);
  if (!spreadsheetId) {
    window.location.href = 'first-setup.html';
  } else {
    try {
      await proveConnection(spreadsheetId, token);
    } catch (err) {
      statusEl.textContent = "couldn't load — try again";
      console.error(err);
    }
  }
}

async function proveConnection(spreadsheetId, token) {
  let existing;
  try {
    existing = await sheetsValuesGet(spreadsheetId, `'${TEST_SHEET_TITLE}'!A1:C1`, token);
  } catch {
    await sheetsBatchUpdate(
      spreadsheetId,
      [{ addSheet: { properties: { title: TEST_SHEET_TITLE } } }],
      token
    );
    existing = [];
  }

  if (existing.length === 0) {
    await sheetsValuesUpdate(spreadsheetId, `'${TEST_SHEET_TITLE}'!A1:C1`, [['Hello', 100, '=B1*2']], token);
  }

  const [row] = await sheetsValuesGet(spreadsheetId, `'${TEST_SHEET_TITLE}'!A1:C1`, token);
  statusEl.innerHTML = `
    <p class="success">Connection proven ✓</p>
    <p>A1: <strong>${row[0]}</strong> &nbsp; B1: <strong>${row[1]}</strong> &nbsp; C1 (formula =B1*2): <strong>${row[2]}</strong></p>
    <p class="hint">Open your Google Sheet directly and look for the "${TEST_SHEET_TITLE}" tab — this same row should be sitting there.</p>
  `;
}
