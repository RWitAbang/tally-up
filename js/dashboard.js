import { requireToken, findTaggedSheet, signOut, getUserProfile } from './google-auth.js';
import { sheetsValuesGet, sheetsValuesBatchGet } from './sheets-api.js';
import { accountTypeLabel } from './account-types.js';
import { formatSignedAmount, CURRENCIES, currencyLabel, currencySymbol } from './currency.js';
import { fitText } from './fit-text.js';
import { createPaginatedList } from './pagination.js';

const META_SHEET_TITLE = '_Tally Accounts';
const ACCOUNTS_PAGE_SIZE = 6;

function emptyTotals() {
  return Object.fromEntries(CURRENCIES.map((code) => [code, 0]));
}

function renderAccountRow(account) {
  const row = document.createElement('a');
  row.className = 'account-row';
  row.href = `account.html?account=${encodeURIComponent(account.tabName)}`;
  row.innerHTML = `
    <div class="account-row-main">
      <span class="account-row-name">${account.bankName}</span>
      <span class="account-row-type">${accountTypeLabel(account.accountType)} · ${account.currency}</span>
      ${account.accountNumber ? `<span class="account-row-number">${account.accountNumber}</span>` : ''}
    </div>
    <div class="account-row-balance ${account.balance < 0 ? 'negative' : 'positive'}">${formatSignedAmount(currencySymbol(account.currency), account.balance)}</div>
  `;
  return row;
}

function renderSection(title, totals, accounts) {
  const section = document.createElement('div');
  section.className = 'dashboard-section';

  const heading = document.createElement('h2');
  heading.textContent = title;
  section.appendChild(heading);

  const subtotals = document.createElement('div');
  subtotals.className = 'section-subtotals';
  subtotals.innerHTML = CURRENCIES.map(
    (code) =>
      `<span class="${totals[code] < 0 ? 'negative' : 'positive'}">${formatSignedAmount(currencySymbol(code), totals[code])}</span>`
  ).join('');
  section.appendChild(subtotals);

  const listEl = document.createElement('div');
  section.appendChild(listEl);

  const paginationEl = document.createElement('div');
  paginationEl.className = 'pagination';
  section.appendChild(paginationEl);

  createPaginatedList({
    listEl,
    paginationEl,
    items: accounts,
    pageSize: ACCOUNTS_PAGE_SIZE,
    renderItem: renderAccountRow,
    onEmpty: (el) => {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = `no ${title.toLowerCase()} accounts yet`;
      el.appendChild(empty);
    },
  });

  return section;
}

function renderDashboard(accounts, totalsEl, sectionsEl) {
  const overallTotals = emptyTotals();
  const personalTotals = emptyTotals();
  const businessTotals = emptyTotals();
  const personalAccounts = [];
  const businessAccounts = [];

  for (const account of accounts) {
    overallTotals[account.currency] += account.balance;
    if (account.category === 'personal') {
      personalTotals[account.currency] += account.balance;
      personalAccounts.push(account);
    } else {
      businessTotals[account.currency] += account.balance;
      businessAccounts.push(account);
    }
  }

  const secondaryCurrencies = CURRENCIES.filter((code) => code !== 'NGN');

  totalsEl.innerHTML = `
    <div class="overall-totals">
      <div class="overall-total overall-total-primary ${overallTotals.NGN < 0 ? 'negative-balance' : ''}">
        <span>Total ${currencyLabel('NGN')} (${currencySymbol('NGN')})</span>
        <strong>${formatSignedAmount(currencySymbol('NGN'), overallTotals.NGN)}</strong>
      </div>
      <div class="overall-totals-secondary">
        ${secondaryCurrencies
          .map(
            (code) => `
          <div class="overall-total ${overallTotals[code] < 0 ? 'negative-balance' : ''}">
            <span>Total ${currencyLabel(code)} (${currencySymbol(code)})</span>
            <strong>${formatSignedAmount(currencySymbol(code), overallTotals[code])}</strong>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  totalsEl.querySelectorAll('.overall-total strong').forEach((el) => fitText(el));

  sectionsEl.innerHTML = '';
  sectionsEl.appendChild(renderSection('Personal', personalTotals, personalAccounts));
  sectionsEl.appendChild(renderSection('Business', businessTotals, businessAccounts));
}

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
    const totalsEl = document.getElementById('totals');
    const sectionsEl = document.getElementById('sections');

    try {
      const metaRows = await sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:F`, token);

      const ranges = metaRows.map(([tabName]) => `'${tabName}'!D2:D`);
      const balanceRanges = ranges.length > 0 ? await sheetsValuesBatchGet(spreadsheetId, ranges, token, 'UNFORMATTED_VALUE') : [];

      const accounts = metaRows.map(([tabName, bankName, accountNumber, accountType, currency, category], i) => {
        const values = balanceRanges[i]?.values || [];
        const lastRow = values[values.length - 1];
        const balance = lastRow ? Number(lastRow[0]) : 0;
        return { tabName, bankName, accountNumber, accountType, currency, category, balance };
      });

      renderDashboard(accounts, totalsEl, sectionsEl);

      statusEl.textContent = '';
      contentEl.hidden = false;
    } catch {
      statusEl.textContent = "couldn't load — try again";
    }
  }
}
