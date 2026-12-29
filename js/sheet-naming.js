// Builds the tab name for a new account — Bank Name + Account Type (e.g.
// "GT Current"), with a numeric suffix only if that exact combination
// already exists. Shared by Account Setup and the multi-account workbook
// import so the rule can't drift between the two. Carries forward the same
// convention the old Export to Excel feature used for its sheet names.
import { accountTypeLabel } from './account-types.js';

function sanitizeTabName(name) {
  // Google Sheets disallows these characters in a tab name.
  const base = (name || 'Account').replace(/[\\/?*[\]:]/g, '').slice(0, 100) || 'Account';
  return base;
}

export function uniqueTabName(bankName, accountType, existingNames) {
  const base = sanitizeTabName(`${bankName} ${accountTypeLabel(accountType)}`.trim());
  if (!existingNames.has(base)) return base;

  let counter = 2;
  let candidate = `${base} (${counter})`;
  while (existingNames.has(candidate)) {
    counter++;
    candidate = `${base} (${counter})`;
  }
  return candidate;
}
