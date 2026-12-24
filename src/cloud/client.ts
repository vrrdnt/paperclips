import { AuthClient, type Session } from '@supabase/auth-js';
import { settings } from './config';

const { url, key, storageKey } = settings;
const auth = new AuthClient({
  url: url + '/auth/v1', headers: { apikey: key }, storageKey,
  flowType: 'pkce', detectSessionInUrl: false,
});

export function observeSession(listener: (session: Session | null) => void) {
  return auth.onAuthStateChange((_event, session) => listener(session)).data.subscription;
}

export async function google() {
  const { error } = await auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: location.origin + '/?clip-login=1' },
  });
  if (error) throw error;
}

export async function exchange(code: string) {
  const { error } = await auth.exchangeCodeForSession(code);
  if (error) throw error;
}

export async function emailCode(email: string, token: string) {
  const { error } = token
    ? await auth.verifyOtp({ email, token, type: 'email' })
    : await auth.signInWithOtp({ email });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export type Version = { slot: number; revision: string; receivedAt: string };

async function rpc<T>(owner: string, method: string, body: object = {}): Promise<T> {
  const { data: { session }, error } = await auth.getSession();
  if (error || !session || session.user.id !== owner) throw new Error('Session changed');
  // The database derives ownership from the verified JWT. No player ID is sent.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url + '/rest/v1/rpc/clip_' + method, {
      method: 'POST', signal: controller.signal, cache: 'no-store', credentials: 'omit',
      headers: { apikey: key, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error('Cloud request failed');
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

export const versions = (owner: string) => rpc<Version[]>(owner, 'versions');
export const read = (owner: string, wanted: string) => rpc<string | null>(owner, 'read', { wanted });
export const write = (owner: string, expected: string | null, encoded: string, replacing: boolean) =>
  rpc<string | null>(owner, 'write', { expected, encoded, replacing });
export const deleteAccount = (owner: string) => rpc<boolean>(owner, 'delete_account');
