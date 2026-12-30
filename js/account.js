import { requireToken, findTaggedSheet } from './google-auth.js';
import { sheetsValuesGet } from './sheets-api.js';
import { deleteTransactionRows } from './transaction-delete.js';
import { formatAmount, formatSignedAmount, currencySymbol } from './currency.js';
import { accountTypeLabel } from './account-types.js';
import { fitText } from './fit-text.js';
import { createPaginatedList } from './pagination.js';
import { formatDateFriendly } from './date-utils.js';
import { showConfirmDialog } from './confirm-dialog.js';

const META_SHEET_TITLE = '_Tally Accounts';
const PAGE_SIZE = 10;
const UNDO_WINDOW_MS = 8000;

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
    const selectToggleButton = document.getElementById('select-toggle');
    const selectionBarEl = document.getElementById('selection-bar');
    const selectionCountEl = document.getElementById('selection-count');
    const undoBannerEl = document.getElementById('undo-banner');
    const undoTextEl = document.getElementById('undo-text');

    let symbol = '';
    let currency = '';
    let openingDate = '';
    let openingBalance = 0;
    let transactions = []; // { row, date, description, amount }
    let history = null;
    let selectionMode = false;
    const selectedRows = new Set();
    let pendingDelete = null;

    document.getElementById('back').addEventListener('click', () => {
      window.location.href = 'dashboard.html';
    });

    document.getElementById('edit-account').addEventListener('click', () => {
      window.location.href = `setup.html?account=${encodeURIComponent(tabName)}`;
    });

    if (!tabName) {
      statusEl.textContent = "couldn't load — try again";
    } else {
      try {
        await loadAccount();

        document.getElementById('add-transaction').addEventListener('click', () => {
          window.location.href = `transaction.html?account=${encodeURIComponent(tabName)}`;
        });

        searchInput.addEventListener('input', () => history.setItems(filteredTransactions()));
        typeSelect.addEventListener('change', () => history.setItems(filteredTransactions()));

        selectToggleButton.addEventListener('click', () => setSelectionMode(!selectionMode));
        document.getElementById('cancel-selection').addEventListener('click', () => setSelectionMode(false));

        document.getElementById('delete-selected').addEventListener('click', async () => {
          const count = selectedRows.size;
          const confirmed = await showConfirmDialog(
            [{ text: `Delete ${count} transaction${count === 1 ? '' : 's'}? You can undo this for a few seconds.` }],
            'Delete'
          );
          if (!confirmed) return;

          await flushPendingDelete();

          const rows = [...selectedRows];
          const removed = transactions.filter((tx) => selectedRows.has(tx.row));
          transactions = transactions.filter((tx) => !selectedRows.has(tx.row));
          selectedRows.clear();
          setSelectionMode(false);

          const timer = setTimeout(flushPendingDelete, UNDO_WINDOW_MS);
          pendingDelete = { rows, removed, timer };

          undoTextEl.textContent = `${count} transaction${count === 1 ? '' : 's'} deleted.`;
          undoBannerEl.hidden = false;
          renderBalanceFromTransactions();
          history.setItems(filteredTransactions());
        });

        document.getElementById('undo-button').addEventListener('click', () => {
          if (!pendingDelete) return;
          clearTimeout(pendingDelete.timer);
          transactions = [...transactions, ...pendingDelete.removed].sort((a, b) => a.row - b.row);
          pendingDelete = null;
          undoBannerEl.hidden = true;
          renderBalanceFromTransactions();
          history.setItems(filteredTransactions());
        });

        statusEl.textContent = '';
        accountContentEl.hidden = false;
      } catch {
        statusEl.textContent = "couldn't load — try again";
      }
    }

    async function loadAccount() {
      const [metaRows, rows] = await Promise.all([
        sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:F`, token),
        sheetsValuesGet(spreadsheetId, `'${tabName}'!A2:D`, token),
      ]);

      const meta = metaRows.find(([rowTabName]) => rowTabName === tabName);
      if (!meta) throw new Error('account not found');

      const [, bankName, accountNumber, accountType, metaCurrency] = meta;
      currency = metaCurrency;
      symbol = currencySymbol(currency);

      nameEl.innerHTML = `${bankName} <span class="account-type-inline">${accountTypeLabel(accountType)}</span>`;
      numberLineEl.textContent = accountNumber || '';

      openingDate = rows[0][0];
      openingBalance = Number(rows[0][3]);
      transactions = rows.slice(1).map(([date, description, amount], i) => ({
        row: i + 3, // row 2 is the opening balance; transactions start at row 3
        date,
        description,
        amount: Number(amount),
      }));
      transactions.sort((a, b) => b.row - a.row);

      renderBalanceFromTransactions();

      startingBalanceRowEl.innerHTML = `
        <div class="transaction-row starting-balance-row">
          <div class="transaction-row-main">
            <span class="transaction-row-desc">Starting Balance</span>
            <span class="transaction-row-date">${formatDateFriendly(openingDate)}</span>
          </div>
          <span class="transaction-row-amount">${formatSignedAmount(symbol, openingBalance)}</span>
        </div>
      `;

      if (!history) {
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
      }
      history.setItems(filteredTransactions());
    }

    function renderBalanceFromTransactions() {
      const balance = openingBalance + transactions.reduce((sum, tx) => sum + tx.amount, 0);
      balanceSectionEl.innerHTML = `
        <div class="account-balance ${balance < 0 ? 'negative-balance' : ''}">
          <span>Current Balance</span>
          <strong>${formatSignedAmount(symbol, balance)}</strong>
        </div>
      `;
      fitText(balanceSectionEl.querySelector('.account-balance strong'), { max: 1.5 });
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
      const row = document.createElement(selectionMode ? 'div' : 'a');
      row.className = 'transaction-row';
      if (!selectionMode) row.href = `transaction.html?account=${encodeURIComponent(tabName)}&transaction=${tx.row}`;
      if (selectedRows.has(tx.row)) row.classList.add('selected');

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

      if (selectionMode) {
        row.addEventListener('click', () => {
          if (selectedRows.has(tx.row)) {
            selectedRows.delete(tx.row);
            row.classList.remove('selected');
          } else {
            selectedRows.add(tx.row);
            row.classList.add('selected');
          }
          updateSelectionBar();
        });
      }

      return row;
    }

    function setSelectionMode(on) {
      selectionMode = on;
      if (!on) selectedRows.clear();
      selectToggleButton.textContent = on ? 'Done' : 'Select';
      historyListEl.classList.toggle('selecting', on);
      history.setItems(filteredTransactions());
      updateSelectionBar();
    }

    function updateSelectionBar() {
      selectionBarEl.hidden = !selectionMode;
      selectionCountEl.textContent = `${selectedRows.size} selected`;
      document.getElementById('delete-selected').disabled = selectedRows.size === 0;
    }

    async function flushPendingDelete() {
      if (!pendingDelete) return;
      const { rows } = pendingDelete;
      clearTimeout(pendingDelete.timer);
      pendingDelete = null;
      undoBannerEl.hidden = true;

      try {
        await deleteTransactionRows(spreadsheetId, tabName, rows, token);
        await loadAccount();
      } catch {
        await loadAccount();
        statusEl.textContent = "couldn't delete — try again";
      }
    }
  }
}
