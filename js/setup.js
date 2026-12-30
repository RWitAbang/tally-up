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
import { downloadImportTemplate, parseImportFile } from './import-transactions.js';
import { writeImportedAccount } from './import-write.js';
import { formatDateFriendly } from './date-utils.js';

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
    const importQuestionEl = document.getElementById('import-question');
    const importChoiceYesButton = document.getElementById('import-choice-yes');
    const importChoiceNoButton = document.getElementById('import-choice-no');
    const importSectionEl = document.getElementById('import-section');
    const importHeaderEl = document.getElementById('import-header');
    const downloadTemplateButton = document.getElementById('download-template');
    const uploadTemplateButton = document.getElementById('upload-template');
    const importFileInput = document.getElementById('import-file');
    const importFilenameEl = document.getElementById('import-filename');
    const importErrorEl = document.getElementById('import-error');
    const importPreviewEl = document.getElementById('import-preview');
    const importSummaryEl = document.getElementById('import-summary');
    const importSkippedEl = document.getElementById('import-skipped');
    const accountFieldsEl = document.getElementById('account-fields');
    const manualBalanceFieldEl = document.getElementById('manual-balance-field');
    const importBalanceReadoutEl = document.getElementById('import-balance-readout');

    let pendingImport = null;

    function resetImportState() {
      pendingImport = null;
      importFileInput.value = '';
      importFilenameEl.hidden = true;
      importErrorEl.textContent = '';
      importPreviewEl.hidden = true;
      importHeaderEl.hidden = false;
    }

    function updateImportBalanceReadout() {
      importBalanceReadoutEl.textContent =
        `Starting Balance: ${currencySymbol(currencySelect.value)}${formatAmount(pendingImport.startingBalance)} (from your imported file)`;
    }

    function showImportChoice() {
      accountFieldsEl.hidden = true;
      importSectionEl.hidden = false;
      resetImportState();
      balanceInput.value = '';
    }

    function showManualEntry() {
      importQuestionEl.hidden = true;
      importSectionEl.hidden = true;
      resetImportState();
      balanceInput.value = '';
      accountFieldsEl.hidden = false;
      manualBalanceFieldEl.hidden = false;
      importBalanceReadoutEl.hidden = true;
    }

    importChoiceYesButton.addEventListener('click', showImportChoice);
    importChoiceNoButton.addEventListener('click', showManualEntry);

    downloadTemplateButton.addEventListener('click', async () => {
      try {
        await downloadImportTemplate();
      } catch (err) {
        importErrorEl.textContent = err.message;
      }
    });
    uploadTemplateButton.addEventListener('click', () => importFileInput.click());

    importFileInput.addEventListener('change', async () => {
      importErrorEl.textContent = '';
      importPreviewEl.hidden = true;
      pendingImport = null;

      const file = importFileInput.files[0];
      if (!file) {
        importFilenameEl.hidden = true;
        return;
      }

      importFilenameEl.textContent = `Selected: ${file.name}`;
      importFilenameEl.hidden = false;

      try {
        const result = await parseImportFile(file);
        if (result.transactions.length === 0) {
          importErrorEl.textContent = 'no valid transactions found in this file';
          importFileInput.value = '';
          importFilenameEl.hidden = true;
          return;
        }

        pendingImport = result;
        balanceInput.value = formatAmount(result.startingBalance);
        importQuestionEl.hidden = true;
        importHeaderEl.hidden = true;
        importFilenameEl.textContent = `Uploaded: ${file.name}`;
        accountFieldsEl.hidden = false;
        manualBalanceFieldEl.hidden = true;
        importBalanceReadoutEl.hidden = false;
        updateImportBalanceReadout();

        const dates = result.transactions.map((t) => t.date).sort();
        const count = result.transactions.length;
        importSummaryEl.textContent =
          `Found ${count} transaction${count === 1 ? '' : 's'}, from ${formatDateFriendly(dates[0])} to ` +
          `${formatDateFriendly(dates[dates.length - 1])}. Starting balance set to ${formatAmount(result.startingBalance)}.`;

        importSkippedEl.innerHTML = '';
        if (result.skipped.length > 0) {
          const header = document.createElement('li');
          header.textContent = `${result.skipped.length} row${result.skipped.length === 1 ? '' : 's'} skipped:`;
          importSkippedEl.appendChild(header);
          for (const skip of result.skipped.slice(0, 10)) {
            const li = document.createElement('li');
            li.textContent = `Row ${skip.row}: ${skip.reason}`;
            importSkippedEl.appendChild(li);
          }
          if (result.skipped.length > 10) {
            const li = document.createElement('li');
            li.textContent = `…and ${result.skipped.length - 10} more`;
            importSkippedEl.appendChild(li);
          }
        }

        importPreviewEl.hidden = false;
      } catch (err) {
        importErrorEl.textContent = err.message;
        importFileInput.value = '';
        importFilenameEl.hidden = true;
      }
    });

    cancelButton.addEventListener('click', () => {
      window.location.href = 'dashboard.html';
    });

    accountNumberInput.addEventListener('input', () => {
      accountNumberInput.value = accountNumberInput.value.replace(/[^0-9]/g, '');
    });

    currencySelect.addEventListener('change', () => {
      balanceSymbolEl.textContent = currencySymbol(currencySelect.value);
      if (pendingImport) updateImportBalanceReadout();
    });
    balanceSymbolEl.textContent = currencySymbol(currencySelect.value);

    restrictCurrencyOptions(currencySelect, accountTypeSelect.value);
    accountTypeSelect.addEventListener('change', () => {
      restrictCurrencyOptions(currencySelect, accountTypeSelect.value);
      const allowed = allowedCurrenciesForType(accountTypeSelect.value);
      if (!allowed.includes(currencySelect.value)) {
        currencySelect.value = allowed[0];
        balanceSymbolEl.textContent = currencySymbol(currencySelect.value);
        if (pendingImport) updateImportBalanceReadout();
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
        importQuestionEl.hidden = true;
        importSectionEl.hidden = true;
        accountFieldsEl.hidden = false;

        const [metaRows, tabRows] = await Promise.all([
          sheetsValuesGet(spreadsheetId, `'${META_SHEET_TITLE}'!A2:F`, token),
          sheetsValuesGet(spreadsheetId, `'${editingTabName}'!A2:D`, token),
        ]);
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

        const [openingRow, ...laterRows] = tabRows;
        balanceInput.value = formatAmount(Number(openingRow[3]));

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

        if (pendingImport) {
          await writeImportedAccount(spreadsheetId, tabName, startingBalance, pendingImport.transactions, token);
        } else {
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
        }

        await sheetsValuesAppend(
          spreadsheetId,
          `'${META_SHEET_TITLE}'!A1:F1`,
          [[tabName, bankName, accountNumber, accountType, currency, category]],
          token,
          'RAW'
        );

        confirmMessageEl.textContent = pendingImport
          ? `Account added! Imported ${pendingImport.transactions.length} transaction${pendingImport.transactions.length === 1 ? '' : 's'}.`
          : 'Account added!';
        form.reset();
        resetImportState();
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
      importQuestionEl.hidden = false;
      importSectionEl.hidden = true;
      accountFieldsEl.hidden = true;
      resetImportState();
      balanceInput.value = '';
      balanceSymbolEl.textContent = currencySymbol(currencySelect.value);
    });

    document.getElementById('done').addEventListener('click', () => {
      window.location.href = 'dashboard.html';
    });
  }
}
