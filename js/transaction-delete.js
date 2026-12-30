// Structurally deletes one or more transaction rows from an account tab and
// repairs every surviving row's Balance formula afterward — deleting a row
// breaks the formula in the row that shifts up into its old position (it
// directly referenced that now-gone cell), so every Balance formula from
// row 3 down gets rewritten fresh rather than trusting Sheets to patch it up.
import { sheetsGetSheetId, sheetsBatchUpdate, sheetsValuesGet, sheetsValuesUpdate } from './sheets-api.js';

export async function deleteTransactionRows(spreadsheetId, tabName, rows, token) {
  const sheetId = await sheetsGetSheetId(spreadsheetId, tabName, token);
  const sortedDescending = [...rows].sort((a, b) => b - a);

  await sheetsBatchUpdate(
    spreadsheetId,
    sortedDescending.map((row) => ({
      deleteDimension: {
        range: { sheetId, dimension: 'ROWS', startIndex: row - 1, endIndex: row },
      },
    })),
    token
  );

  const remainingRows = await sheetsValuesGet(spreadsheetId, `'${tabName}'!A:A`, token);
  const lastRow = remainingRows.length;
  if (lastRow < 3) return;

  const formulas = [];
  for (let row = 3; row <= lastRow; row++) {
    formulas.push([`=D${row - 1}+C${row}`]);
  }
  await sheetsValuesUpdate(spreadsheetId, `'${tabName}'!D3:D${lastRow}`, formulas, token, 'USER_ENTERED');
}
