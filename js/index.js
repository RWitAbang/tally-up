// Routes to the right screen: no Sheet yet → first-ever setup; a Sheet with
// zero accounts → account setup; otherwise → the dashboard.
import { requireToken, findTaggedSheet } from './google-auth.js';
import { sheetsValuesGet } from './sheets-api.js';

const META_SHEET_TITLE = '_Tally Accounts';

const token = await requireToken();
if (token) {
  const spreadsheetId = await findTaggedSheet(token);
  if (!spreadsheetId) {
    window.location.href = 'first-setup.html';
  } else {
    const rows = await sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:A`, token);
    window.location.href = rows.length === 0 ? 'setup.html' : 'dashboard.html';
  }
}
