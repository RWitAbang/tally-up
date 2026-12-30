import { requireToken, findTaggedSheet } from './google-auth.js';
import { sheetsValuesGet } from './sheets-api.js';
import { formatAmount, formatSignedAmount, currencySymbol } from './currency.js';
import { accountTypeLabel } from './account-types.js';
import { fitText } from './fit-text.js';
import { createPaginatedList } from './pagination.js';
import { formatDateFriendly } from './date-utils.js';

const META_SHEET_TITLE = '_Tally Accounts';
const PAGE_SIZE = 10;

const token = await requireToken();
if (token) {
  const spreadsheetId = await findTaggedSheet(token);
  if (!spreadsheetId) {
    window.location.href = 'first-setup.html';
  } else {
    const params = new URLSearchParams(window.location.search);
    const tabName = params.get('account');

    const statusEl = document.getElementById('status');
    const accountContentEl = document.getElementById('account-content');
    const nameEl = document.getElementById('account-name');
    const numberLineEl = document.getElementById('account-number-line');
    const balanceSectionEl = document.getElementById('balance-section');
    const startingBalanceRowEl = document.getElementById('starting-balance-row');
    const historyListEl = document.getElementById('history-list');
    const searchInput = document.getElementById('history-search');
    const typeSelect = document.getElementById('history-type');

    let symbol = '';
    let transactions = [];
    let history = null;

    document.getElementById('back').addEventListener('click', () => {
      window.location.href = 'dashboard.html';
    });

    if (!tabName) {
      statusEl.textContent = "couldn't load — try again";
    } else {
      try {
        const [metaRows, rows] = await Promise.all([
          sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:F`, token),
          sheetsValuesGet(spreadsheetId, `'${tabName}'!A2:D`, token),
        ]);

        const meta = metaRows.find(([rowTabName]) => rowTabName === tabName);
        if (!meta) throw new Error('account not found');

        const [, bankName, accountNumber, accountType, currency] = meta;
        symbol = currencySymbol(currency);

        nameEl.innerHTML = `${bankName} <span class="account-type-inline">${accountTypeLabel(accountType)}</span>`;
        numberLineEl.textContent = accountNumber || '';

        const [openingDate, , , openingBalance] = rows[0];
        transactions = rows.slice(1).map(([date, description, amount, balance]) => ({
          date,
          description,
          amount: Number(amount),
          balance: Number(balance),
        }));
        transactions.reverse();

        const currentBalance = rows.length > 1 ? Number(rows[rows.length - 1][3]) : Number(openingBalance);
        balanceSectionEl.innerHTML = `
          <div class="account-balance ${currentBalance < 0 ? 'negative-balance' : ''}">
            <span>Current Balance</span>
            <strong>${formatSignedAmount(symbol, currentBalance)}</strong>
          </div>
        `;
        fitText(balanceSectionEl.querySelector('.account-balance strong'), { max: 1.5 });

        startingBalanceRowEl.innerHTML = `
          <div class="transaction-row starting-balance-row">
            <div class="transaction-row-main">
              <span class="transaction-row-desc">Starting Balance</span>
              <span class="transaction-row-date">${formatDateFriendly(openingDate)}</span>
            </div>
            <span class="transaction-row-amount">${formatSignedAmount(symbol, Number(openingBalance))}</span>
          </div>
        `;

        history = createPaginatedList({
          listEl: historyListEl,
          paginationEl: document.getElementById('pagination'),
          items: [],
          pageSize: PAGE_SIZE,
          renderItem: renderTransactionRow,
          onEmpty: (el) => {
            const message = transactions.length === 0 ? 'no transactions yet' : 'no matching transactions';
            el.innerHTML = `<p class="empty-state">${message}</p>`;
          },
        });

        history.setItems(filteredTransactions());

        document.getElementById('add-transaction').addEventListener('click', () => {
          window.location.href = `transaction.html?account=${encodeURIComponent(tabName)}`;
        });

        searchInput.addEventListener('input', () => history.setItems(filteredTransactions()));
        typeSelect.addEventListener('change', () => history.setItems(filteredTransactions()));

        statusEl.textContent = '';
        accountContentEl.hidden = false;
      } catch {
        statusEl.textContent = "couldn't load — try again";
      }
    }

    function filteredTransactions() {
      const query = searchInput.value.trim().toLowerCase().replace(/,/g, '');
      const type = typeSelect.value;
      return transactions.filter((tx) => {
        const txType = tx.amount < 0 ? 'expense' : 'inflow';
        if (type !== 'all' && txType !== type) return false;
        if (!query) return true;
        const description = (tx.description || '').toLowerCase();
        if (description.includes(query)) return true;
        const numericQuery = Math.abs(Number(query));
        const absAmount = Math.abs(tx.amount);
        if (query !== '' && !Number.isNaN(numericQuery) && absAmount === numericQuery) return true;
        return String(absAmount).includes(query);
      });
    }

    function renderTransactionRow(tx) {
      const row = document.createElement('div');
      row.className = 'transaction-row';

      const main = document.createElement('div');
      main.className = 'transaction-row-main';
      const desc = document.createElement('span');
      desc.className = 'transaction-row-desc';
      desc.textContent = tx.description || '(no description)';
      const date = document.createElement('span');
      date.className = 'transaction-row-date';
      date.textContent = formatDateFriendly(tx.date);
      main.append(desc, date);

      const amount = document.createElement('span');
      amount.className = `transaction-row-amount ${tx.amount < 0 ? 'expense' : 'inflow'}`;
      amount.textContent = `${tx.amount < 0 ? '−' : '+'}${symbol}${formatAmount(Math.abs(tx.amount))}`;

      row.append(main, amount);
      return row;
    }
  }
}
