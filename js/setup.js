import { requireToken, findTaggedSheet, signOut } from './google-auth.js';
import {
  sheetsValuesGet,
  sheetsValuesUpdate,
  sheetsValuesAppend,
  sheetsBatchUpdate,
  sheetsGetTabTitles,
} from './sheets-api.js';
import { formatAmount, parseAmount, attachLiveAmountFormatting, currencySymbol } from './currency.js';
import { allowedCurrenciesForType, restrictCurrencyOptions } from './account-currency-rules.js';
import { uniqueTabName } from './sheet-naming.js';

const META_SHEET_TITLE = '_Tally Accounts';

function todayISODate() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

const token = await requireToken();
if (token) {
  const spreadsheetId = await findTaggedSheet(token);
  if (!spreadsheetId) {
    window.location.href = 'first-setup.html';
  } else {
    document.getElementById('sign-out').addEventListener('click', signOut);

    const statusEl = document.getElementById('status');
    const form = document.getElementById('setup-form');
    const formSection = document.getElementById('form-section');
    const confirmSection = document.getElementById('confirm-section');
    const errorEl = document.getElementById('error');
    const balanceInput = document.getElementById('starting_balance');
    const balanceErrorEl = document.getElementById('balance-error');
    const pageTitle = document.getElementById('page-title');
    const welcomeDescEl = document.getElementById('welcome-desc');
    const saveButton = document.getElementById('save-button');
    const cancelButton = document.getElementById('cancel');
    const accountNumberInput = document.getElementById('account_number');
    const currencySelect = document.getElementById('currency');
    const accountTypeSelect = document.getElementById('account_type');
    const balanceSymbolEl = document.getElementById('balance-symbol');
    const confirmMessageEl = document.getElementById('confirm-message');

    cancelButton.addEventListener('click', () => {
      window.location.href = 'dashboard.html';
    });

    accountNumberInput.addEventListener('input', () => {
      accountNumberInput.value = accountNumberInput.value.replace(/[^0-9]/g, '');
    });

    currencySelect.addEventListener('change', () => {
      balanceSymbolEl.textContent = currencySymbol(currencySelect.value);
    });
    balanceSymbolEl.textContent = currencySymbol(currencySelect.value);

    restrictCurrencyOptions(currencySelect, accountTypeSelect.value);
    accountTypeSelect.addEventListener('change', () => {
      restrictCurrencyOptions(currencySelect, accountTypeSelect.value);
      const allowed = allowedCurrenciesForType(accountTypeSelect.value);
      if (!allowed.includes(currencySelect.value)) {
        currencySelect.value = allowed[0];
        balanceSymbolEl.textContent = currencySymbol(currencySelect.value);
      }
    });

    attachLiveAmountFormatting(balanceInput);
    balanceInput.addEventListener('blur', () => {
      if (balanceInput.value.trim() === '') {
        balanceErrorEl.textContent = '';
        return;
      }
      const parsed = parseAmount(balanceInput.value);
      if (Number.isNaN(parsed)) {
        balanceErrorEl.textContent = 'Please enter a number';
      } else {
        balanceErrorEl.textContent = '';
        balanceInput.value = formatAmount(parsed);
      }
    });

    const existingRows = await sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:A`, token);
    const isFirstAccount = existingRows.length === 0;
    if (isFirstAccount) {
      pageTitle.textContent = 'Welcome to Tally Up';
      welcomeDescEl.hidden = false;
    } else {
      cancelButton.hidden = false;
    }

    statusEl.textContent = '';
    formSection.hidden = false;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      errorEl.textContent = '';
      balanceErrorEl.textContent = '';

      const bankName = form.bank_name.value.trim();
      const accountNumber = form.account_number.value.trim();
      const accountType = form.account_type.value;
      const currency = form.currency.value;
      const category = form.category.value;

      if (!bankName) {
        errorEl.textContent = 'please enter a bank name';
        return;
      }

      let startingBalance = 0;
      if (balanceInput.value.trim() !== '') {
        const parsed = parseAmount(balanceInput.value);
        if (Number.isNaN(parsed)) {
          balanceErrorEl.textContent = 'Please enter a number';
          return;
        }
        startingBalance = parsed;
      }

      saveButton.disabled = true;
      saveButton.textContent = 'Saving…';

      try {
        const existingTitles = await sheetsGetTabTitles(spreadsheetId, token);
        const tabName = uniqueTabName(bankName, accountType, existingTitles);

        await sheetsBatchUpdate(spreadsheetId, [{ addSheet: { properties: { title: tabName } } }], token);
        await sheetsValuesUpdate(
          spreadsheetId,
          `'${tabName}'!A1:D2`,
          [
            ['Date', 'Description', 'Amount', 'Balance'],
            [todayISODate(), 'Starting Balance', '', startingBalance],
          ],
          token,
          'RAW'
        );
        await sheetsValuesAppend(
          spreadsheetId,
          `'${META_SHEET_TITLE}'!A1:F1`,
          [[tabName, bankName, accountNumber, accountType, currency, category]],
          token,
          'RAW'
        );

        confirmMessageEl.textContent = 'Account added!';
        form.reset();
        saveButton.disabled = false;
        saveButton.textContent = 'Save Account';
        formSection.hidden = true;
        confirmSection.hidden = false;
      } catch {
        errorEl.textContent = "couldn't save — try again";
        saveButton.disabled = false;
        saveButton.textContent = 'Save Account';
      }
    });

    document.getElementById('add-another').addEventListener('click', () => {
      pageTitle.textContent = 'Add an Account';
      welcomeDescEl.hidden = true;
      confirmSection.hidden = true;
      formSection.hidden = false;
      cancelButton.hidden = false;
      balanceSymbolEl.textContent = currencySymbol(currencySelect.value);
    });

    document.getElementById('done').addEventListener('click', () => {
      window.location.href = 'dashboard.html';
    });
  }
}
