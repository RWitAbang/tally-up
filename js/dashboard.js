// Minimal for now — just proves accounts round-trip through the real Sheet.
// Slice 3 adds the real totals, grouped into Personal/Business sections.
import { requireToken, findTaggedSheet, signOut, getUserProfile } from './google-auth.js';
import { sheetsValuesGet } from './sheets-api.js';
import { accountTypeLabel } from './account-types.js';
import { currencySymbol } from './currency.js';

const META_SHEET_TITLE = '_Tally Accounts';

const token = await requireToken();
if (token) {
  const spreadsheetId = await findTaggedSheet(token);
  if (!spreadsheetId) {
    window.location.href = 'first-setup.html';
  } else {
    document.getElementById('sign-out').addEventListener('click', signOut);
    document.getElementById('add-account').addEventListener('click', () => {
      window.location.href = 'setup.html';
    });

    getUserProfile(token).then((profile) => {
      if (profile?.given_name) {
        document.getElementById('greeting').textContent = `Hi, ${profile.given_name}`;
      }
    });

    const statusEl = document.getElementById('status');
    const contentEl = document.getElementById('dashboard-content');
    const listEl = document.getElementById('accounts-list');

    try {
      const rows = await sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:F`, token);

      if (rows.length === 0) {
        listEl.innerHTML = '<p class="empty-state">No accounts yet.</p>';
      } else {
        for (const [, bankName, accountNumber, accountType, currency] of rows) {
          const row = document.createElement('div');
          row.className = 'account-row';
          row.innerHTML = `
            <div class="account-row-main">
              <span class="account-row-name">${bankName}</span>
              <span class="account-row-type">${accountTypeLabel(accountType)}</span>
              ${accountNumber ? `<span class="account-row-number">${accountNumber}</span>` : ''}
            </div>
            <span class="account-row-balance">${currencySymbol(currency)}</span>
          `;
          listEl.appendChild(row);
        }
      }

      statusEl.textContent = '';
      contentEl.hidden = false;
    } catch {
      statusEl.textContent = "couldn't load — try again";
    }
  }
}
