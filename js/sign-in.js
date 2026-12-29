import { requestToken, findTaggedSheet } from './google-auth.js';

const button = document.getElementById('google-sign-in');
const errorEl = document.getElementById('error');

button.addEventListener('click', async () => {
  errorEl.textContent = '';
  button.disabled = true;
  button.textContent = 'Signing in…';

  try {
    const token = await requestToken({ interactive: true });
    const sheetId = await findTaggedSheet(token);
    window.location.href = sheetId ? 'index.html' : 'first-setup.html';
  } catch {
    errorEl.textContent = "couldn't sign in, try again";
    button.disabled = false;
    button.textContent = 'Sign in with Google';
  }
});
