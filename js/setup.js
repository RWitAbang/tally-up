import { requireToken, findTaggedSheet, signOut } from './google-auth.js';
import {
  sheetsValuesGet,
  sheetsValuesUpdate,
  sheetsValuesAppend,
  sheetsBatchUpdate,
  sheetsGetTabTitles,
  sheetsGetSheetId,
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

    const params = new URLSearchParams(window.location.search);
    const editingTabName = params.get('account');

    const statusEl = document.getElementById('status');
    const form = document.getElementById('setup-form');
    const formSection = document.getElementById('form-section');
    const confirmSection = document.getElementById('confirm-section');
    const errorEl = document.getElementById('error');
    const balanceInput = document.getElementById('starting_balance');
    const balanceErrorEl = document.getElementById('balance-error');
    const balanceLockHintEl = document.getElementById('balance-lock-hint');
    const currencyLockHintEl = document.getElementById('currency-lock-hint');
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

    let metaRow = null; // sheet row number of this account in _Tally Accounts, edit mode only
    let originalBankName = '';
    let originalAccountType = '';

    try {
      if (editingTabName) {
        pageTitle.textContent = 'Edit Account';
        saveButton.textContent = 'Save Changes';
        cancelButton.hidden = false;

        const metaRows = await sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:F`, token);
        const index = metaRows.findIndex(([tabName]) => tabName === editingTabName);
        if (index === -1) throw new Error('account not found');
        metaRow = index + 2;

        const [, bankName, accountNumber, accountType, currency, category] = metaRows[index];
        originalBankName = bankName;
        originalAccountType = accountType;
        form.bank_name.value = bankName;
        form.account_number.value = accountNumber || '';
        form.account_type.value = accountType;
        restrictCurrencyOptions(currencySelect, accountType);
        form.currency.value = currency;
        form.category.value = category;
        balanceSymbolEl.textContent = currencySymbol(currency);

        const [openingRow] = await sheetsValuesGet(spreadsheetId, `'${editingTabName}'!A2:D2`, token);
        balanceInput.value = formatAmount(Number(openingRow[3]));

        const laterRows = await sheetsValuesGet(spreadsheetId, `'${editingTabName}'!A3:A`, token);
        if (laterRows.length > 0) {
          balanceInput.disabled = true;
          balanceLockHintEl.hidden = false;
          currencySelect.disabled = true;
          currencyLockHintEl.hidden = false;
          accountTypeSelect.disabled = true; // changing type could force an incompatible currency switch
        }
      } else {
        const existingRows = await sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:A`, token);
        const isFirstAccount = existingRows.length === 0;
        if (isFirstAccount) {
          pageTitle.textContent = 'Welcome to Tally Up';
          welcomeDescEl.hidden = false;
        } else {
          cancelButton.hidden = false;
        }
      }

      statusEl.textContent = '';
      formSection.hidden = false;
    } catch {
      statusEl.textContent = "couldn't load — try again";
    }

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
        if (editingTabName) {
          let tabName = editingTabName;

          if (bankName !== originalBankName || accountType !== originalAccountType) {
            const existingTitles = await sheetsGetTabTitles(spreadsheetId, token);
            existingTitles.delete(editingTabName);
            tabName = uniqueTabName(bankName, accountType, existingTitles);

            if (tabName !== editingTabName) {
              const sheetId = await sheetsGetSheetId(spreadsheetId, editingTabName, token);
              await sheetsBatchUpdate(
                spreadsheetId,
                [{ updateSheetProperties: { properties: { sheetId, title: tabName }, fields: 'title' } }],
                token
              );
            }
          }

          await sheetsValuesUpdate(
            spreadsheetId,
            `'${META_SHEET_TITLE}'!A${metaRow}:F${metaRow}`,
            [[tabName, bankName, accountNumber, accountType, currency, category]],
            token,
            'RAW'
          );

          if (!balanceInput.disabled) {
            await sheetsValuesUpdate(spreadsheetId, `'${tabName}'!D2`, [[startingBalance]], token, 'RAW');
          }

          window.location.href = 'dashboard.html';
          return;
        }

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
        saveButton.textContent = editingTabName ? 'Save Changes' : 'Save Account';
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
