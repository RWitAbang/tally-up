import { requireToken, findTaggedSheet } from './google-auth.js';
import { sheetsValuesGet, sheetsValuesUpdate } from './sheets-api.js';
import { deleteTransactionRows } from './transaction-delete.js';
import { parseAmount, formatAmount, attachLiveAmountFormatting, currencySymbol } from './currency.js';
import { accountTypeLabel } from './account-types.js';
import { formatDateFriendly } from './date-utils.js';
import { showConfirmDialog } from './confirm-dialog.js';

const META_SHEET_TITLE = '_Tally Accounts';

const token = await requireToken();
if (token) {
  const spreadsheetId = await findTaggedSheet(token);
  if (!spreadsheetId) {
    window.location.href = 'first-setup.html';
  } else {
    const params = new URLSearchParams(window.location.search);
    const preselectedAccount = params.get('account');
    const editingRow = params.get('transaction');

    const statusEl = document.getElementById('status');
    const form = document.getElementById('transaction-form');
    const accountSelect = document.getElementById('account');
    const dateInput = document.getElementById('date');
    const dateFriendlyEl = document.getElementById('date-friendly');
    const descriptionInput = document.getElementById('description');
    const amountInput = document.getElementById('amount');
    const amountSymbolEl = document.getElementById('amount-symbol');
    const amountErrorEl = document.getElementById('amount-error');
    const errorEl = document.getElementById('error');
    const saveButton = document.getElementById('save-button');
    const deleteButton = document.getElementById('delete');
    const pageTitle = document.getElementById('page-title');

    attachLiveAmountFormatting(amountInput);

    function backToAccount(tabName) {
      window.location.href = `account.html?account=${encodeURIComponent(tabName)}`;
    }

    try {
      if (editingRow && !preselectedAccount) throw new Error('missing account for edit');

      const [metaRows, existingRows] = await Promise.all([
        sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:F`, token),
        editingRow
          ? sheetsValuesGet(spreadsheetId, `'${preselectedAccount}'!A${editingRow}:C${editingRow}`, token)
          : Promise.resolve(null),
      ]);
      const currencyByTab = new Map(metaRows.map(([tabName, , , , currency]) => [tabName, currency]));

      function updateAmountSymbol() {
        const currency = currencyByTab.get(accountSelect.value);
        amountSymbolEl.textContent = currency ? currencySymbol(currency) : '';
      }

      function updateFriendlyDate() {
        dateFriendlyEl.textContent = dateInput.value ? formatDateFriendly(dateInput.value) : '';
      }

      const placeholderOption = document.createElement('option');
      placeholderOption.value = '';
      placeholderOption.textContent = 'Select an account';
      placeholderOption.disabled = true;
      accountSelect.appendChild(placeholderOption);

      for (const [tabName, bankName, accountNumber, accountType] of metaRows) {
        const option = document.createElement('option');
        option.value = tabName;
        option.textContent = accountNumber
          ? `${bankName} — ${accountTypeLabel(accountType)} — ${accountNumber}`
          : `${bankName} — ${accountTypeLabel(accountType)}`;
        accountSelect.appendChild(option);
      }

      accountSelect.addEventListener('change', updateAmountSymbol);
      dateInput.addEventListener('change', updateFriendlyDate);

      if (editingRow) {
        const [existing] = existingRows;
        if (!existing) throw new Error('transaction not found');

        const [date, description, amount] = existing;
        const signedAmount = Number(amount);

        pageTitle.textContent = 'Edit Transaction';
        saveButton.textContent = 'Save Changes';
        deleteButton.hidden = false;

        accountSelect.value = preselectedAccount;
        accountSelect.disabled = true;
        form.type.value = signedAmount < 0 ? 'expense' : 'inflow';
        dateInput.value = date;
        descriptionInput.value = description || '';
        amountInput.value = formatAmount(Math.abs(signedAmount));
        updateAmountSymbol();
        updateFriendlyDate();
      } else {
        dateInput.value = new Date().toISOString().slice(0, 10);
        accountSelect.value = preselectedAccount || '';
        updateAmountSymbol();
        updateFriendlyDate();
      }

      statusEl.textContent = '';
      form.hidden = false;

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        errorEl.textContent = '';
        amountErrorEl.textContent = '';

        const tabName = accountSelect.value;
        const type = form.type.value;
        const date = dateInput.value;
        const description = descriptionInput.value.trim();
        const amount = parseAmount(amountInput.value);

        if (!tabName) {
          errorEl.textContent = 'please choose an account';
          return;
        }

        if (Number.isNaN(amount) || amount <= 0) {
          amountErrorEl.textContent = 'please enter an amount';
          return;
        }

        const originalButtonText = saveButton.textContent;
        saveButton.disabled = true;
        saveButton.textContent = 'Saving…';
        const signedAmount = type === 'inflow' ? amount : -amount;

        try {
          if (editingRow) {
            await sheetsValuesUpdate(
              spreadsheetId,
              `'${tabName}'!A${editingRow}:C${editingRow}`,
              [[date, description, signedAmount]],
              token,
              'RAW'
            );
          } else {
            const existingRows = await sheetsValuesGet(spreadsheetId, `'${tabName}'!A:A`, token);
            const nextRow = existingRows.length + 1;

            await sheetsValuesUpdate(
              spreadsheetId,
              `'${tabName}'!A${nextRow}:C${nextRow}`,
              [[date, description, signedAmount]],
              token,
              'RAW'
            );
            await sheetsValuesUpdate(
              spreadsheetId,
              `'${tabName}'!D${nextRow}:D${nextRow}`,
              [[`=D${nextRow - 1}+C${nextRow}`]],
              token,
              'USER_ENTERED'
            );
          }

          backToAccount(tabName);
        } catch {
          errorEl.textContent = "couldn't save — try again";
          saveButton.disabled = false;
          saveButton.textContent = originalButtonText;
        }
      });

      deleteButton.addEventListener('click', async () => {
        const confirmed = await showConfirmDialog("Delete this transaction? This can't be undone.", 'Delete');
        if (!confirmed) return;

        try {
          await deleteTransactionRows(spreadsheetId, preselectedAccount, [Number(editingRow)], token);
          backToAccount(preselectedAccount);
        } catch {
          errorEl.textContent = "couldn't delete — try again";
        }
      });

      document.getElementById('cancel').addEventListener('click', () => {
        if (preselectedAccount) {
          backToAccount(preselectedAccount);
        } else {
          window.location.href = 'dashboard.html';
        }
      });
    } catch {
      statusEl.textContent = "couldn't load — try again";
    }
  }
}
