const url = import.meta.env.VITE_SUPABASE_URL ?? '';
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
export const configured = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) && /^sb_publishable_[\w-]+$/.test(key);
export const settings = {
  url, key, storageKey: 'paperclips-auth-' + url.split('.')[0].slice(8),
  google: import.meta.env.VITE_SUPABASE_GOOGLE === 'true',
  email: import.meta.env.VITE_SUPABASE_EMAIL_OTP === 'true',
};

// Remove the PKCE code before rendering analytics or opening a dialog.
// A callback never grants permission to read or replace local progress.
export function captureCallback() {
  if (!configured || typeof window === 'undefined') return null;
  const here = new URL(location.href);
  if (!here.searchParams.has('clip-login')) return null;
  const code = here.searchParams.get('code');
  try { history.replaceState(history.state, '', here.pathname); }
  catch { return ''; }
  return code ?? '';
}

export function returningPlayer() {
  try { return configured && Boolean(localStorage.getItem(settings.storageKey)); }
  catch { return false; }
}
