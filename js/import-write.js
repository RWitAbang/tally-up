// Writes a parsed import result (see js/import-transactions.js) into a
// brand-new account tab: header + opening-balance row, then every imported
// transaction as a real row with its Balance cell as a live formula — the
// exact same shape manual entry produces, just all at once.
import { sheetsValuesUpdate } from './sheets-api.js';

function todayISODate() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

export async function writeImportedAccount(spreadsheetId, tabName, startingBalance, transactions, token) {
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

  if (transactions.length === 0) return;

  const lastRow = 2 + transactions.length;
  const rows = transactions.map((t) => [
    t.date,
    t.description,
    t.type === 'inflow' ? t.amount : -t.amount,
  ]);
  await sheetsValuesUpdate(spreadsheetId, `'${tabName}'!A3:C${lastRow}`, rows, token, 'RAW');

  const formulas = [];
  for (let row = 3; row <= lastRow; row++) {
    formulas.push([`=D${row - 1}+C${row}`]);
  }
  await sheetsValuesUpdate(spreadsheetId, `'${tabName}'!D3:D${lastRow}`, formulas, token, 'USER_ENTERED');
}
