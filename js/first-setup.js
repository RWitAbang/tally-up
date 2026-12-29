import { requireToken, cacheSheetId } from './google-auth.js';
import { GOOGLE_PICKER_API_KEY } from './google-client-config.js';
import { driveCreateSheet, sheetsBatchUpdate, sheetsValuesUpdate } from './sheets-api.js';

const statusEl = document.getElementById('status');
const chooseButton = document.getElementById('choose-folder');
const errorEl = document.getElementById('error');

const META_SHEET_TITLE = '_Tally Accounts';
const META_HEADER = ['Tab Name', 'Bank Name', 'Account Number', 'Account Type', 'Currency', 'Category'];

const token = await requireToken();
if (token) {
  await new Promise((resolve) => gapi.load('picker', resolve));
  statusEl.innerHTML = '';
  chooseButton.hidden = false;
}

function openFolderPicker(token) {
  return new Promise((resolve, reject) => {
    const view = new google.picker.DocsView(google.picker.ViewId.FOLDERS)
      .setSelectFolderEnabled(true)
      .setIncludeFolders(true);

    const picker = new google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setDeveloperKey(GOOGLE_PICKER_API_KEY)
      .setCallback((data) => {
        if (data.action === google.picker.Action.PICKED) {
          resolve(data.docs[0].id);
        } else if (data.action === google.picker.Action.CANCEL) {
          reject(new Error('cancelled'));
        }
      })
      .build();
    picker.setVisible(true);
  });
}

chooseButton.addEventListener('click', async () => {
  errorEl.textContent = '';
  try {
    const folderId = await openFolderPicker(token);
    chooseButton.hidden = true;
    statusEl.innerHTML = '<div class="spinner"></div>';

    const spreadsheetId = await driveCreateSheet({ token, name: 'Tally Up', folderId });
    // A brand-new Sheet always comes with one default, empty tab (sheetId 0)
    // — replace it with the real metadata tab instead of leaving it behind.
    await sheetsBatchUpdate(
      spreadsheetId,
      [{ addSheet: { properties: { title: META_SHEET_TITLE } } }, { deleteSheet: { sheetId: 0 } }],
      token
    );
    await sheetsValuesUpdate(spreadsheetId, `'${META_SHEET_TITLE}'!A1:F1`, [META_HEADER], token);

    cacheSheetId(spreadsheetId);

    window.location.href = 'setup.html';
  } catch (err) {
    if (err.message !== 'cancelled') {
      errorEl.textContent = "couldn't set up your Sheet, try again";
    }
    statusEl.innerHTML = '';
    chooseButton.hidden = false;
  }
});
