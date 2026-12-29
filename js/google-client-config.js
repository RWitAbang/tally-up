// Public by design — like the old Supabase anon key, these are safe to commit.
// Real access control comes from the OAuth Client ID's "Authorized JavaScript
// origins" list and the API key's referrer restriction, both set in the
// Google Cloud Console — not from keeping these values secret.
//
// Fill these in after completing the Google Cloud Console setup (see
// devpost/checklist.md, Slice 1).

export const GOOGLE_CLIENT_ID = '960902271595-b8c5id7cdmddnu0tbcdkuu9gdeogdivc.apps.googleusercontent.com';
export const GOOGLE_PICKER_API_KEY = 'AIzaSyC4InLHRsw8Vz0ffUcs5HbUv5AkDB5hGTw';

// Tally Up's own scope: only files it creates or the user explicitly picks —
// never the whole Drive. `userinfo.profile` is just the name/picture Google
// already shows you everywhere — used only for the dashboard greeting.
export const GOOGLE_SCOPE =
  'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.profile';

// Marks the one Sheet Tally Up creates, so it can find it again later without
// remembering anything on the device itself.
export const APP_TAG_KEY = 'tallyUpApp';
export const APP_TAG_VALUE = 'true';
