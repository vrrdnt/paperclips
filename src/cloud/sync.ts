import { game } from '../game/runtime';
import { SAVE_KEY } from '../game/persistence';
import type { MessageKey } from '../i18n/message';
import type { Version } from './client';
import { inspectCheckpoint, pack, unpack } from './codec';
import { captureCallback, configured, returningPlayer, settings } from './config';
import { SaveLink } from './link';

interface CloudState {
  open: boolean;
  busy: boolean;
  email: string;
  versions: Version[] | null;
  preview: (ReturnType<typeof inspectCheckpoint> & { revision: string }) | null;
  status: MessageKey | null;
  automatic: boolean;
  codeSent: boolean;
}

const empty = { versions: null, preview: null, status: null, automatic: false, codeSent: false };
const callback = captureCallback();
let state: CloudState = { ...empty, open: callback !== null, busy: false, email: '' };
const listeners = new Set<() => void>();
export const snapshot = () => state;
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function show(fields: Partial<CloudState>) {
  state = { ...state, ...fields };
  listeners.forEach(listener => listener());
}

let owner = '';
let link: SaveLink | undefined;
let active = false;
let generation = 0;
let lastRecord = '';
let running = false;

function stop(status: MessageKey | null = null) {
  link?.pause();
  show({ automatic: false, status });
}

async function attempt(action: (current: () => boolean) => Promise<void>) {
  if (running) return;
  running = true;
  const start = generation;
  const current = () => start === generation;
  show({ busy: true });
  try {
    await action(current);
  } catch (error) {
    if (current()) show({ status: error instanceof RangeError ? 'cloud.size' : 'cloud.failed' });
  } finally {
    running = false;
    show({ busy: false });
    if (!current() && owner && state.open) void refresh();
  }
}

function session(id: string, email: string) {
  if (owner === id) return;
  generation++;
  if (link?.owner !== id) {
    link?.pause();
    link = undefined;
  }
  owner = id;
  lastRecord = '';
  if (id && !link) {
    try { link = new SaveLink(id, localStorage, game.checkpoint); }
    catch { /* Read-only comparison still works. */ }
  }
  show({ ...empty, email, automatic: !!link?.revision });
  // Supabase holds an auth lock during the callback. Fetch only after release.
  if (id && !running) setTimeout(() => void refresh(), 0);
}

async function start() {
  if (active || !configured) return;
  active = true;
  try {
    const api = await import('./client');
    api.observeSession(user => session(user?.user.id ?? '', user?.user.email ?? ''));
    if (callback !== null) await attempt(async () => { await api.exchange(callback); });
  } catch {
    active = false;
    show({ status: 'cloud.failed' });
  }
}

// Signing in or reopening the app never authorizes an upload or a restore.
export function openCloud() {
  show({ open: true });
  if (!active) void start();
  else if (owner) void refresh();
}
export function closeCloud() { show({ open: false, preview: null }); }
export function signIn(email?: string, token = '') {
  return attempt(async current => {
    const api = await import('./client');
    if (!email) {
      if (!settings.google || !game.save().ok) throw new Error();
      await api.google();
    } else {
      if (!settings.email) throw new Error();
      await api.emailCode(email.trim(), token.trim());
      if (current()) show({ codeSent: true, status: 'cloud.sent' });
    }
  });
}
export function changeEmail() { show({ codeSent: false, status: null }); }
export function signOut(remove: boolean) {
  const account = owner;
  return attempt(async current => {
    const api = await import('./client');
    if (!current() || !account) return;
    stop();
    if (remove && !await api.deleteAccount(account)) {
      if (current()) show({ status: 'cloud.reauthenticate' });
      return;
    }
    if (current()) await api.signOut();
  });
}

async function preview(version: Version, current: () => boolean) {
  const raw = await (await import('./client')).read(owner, version.revision);
  if (!raw) throw new Error();
  try {
    const checkpoint = await unpack(raw);
    if (current() && state.open) show({ preview: { ...checkpoint, revision: version.revision } });
  } catch {
    if (current()) stop('cloud.unreadable');
  }
}
export function inspect(version: Version) {
  show({ preview: null, status: null });
  return attempt(current => preview(version, current));
}

export function refresh() {
  if (!owner || (!state.open && !link?.revision)) return;
  return attempt(async current => {
    const versions = await (await import('./client')).versions(owner);
    if (!current()) return;
    if (link?.revision && (versions[0]?.revision !== link.revision || !link.matches())) {
      stop('cloud.conflict');
    }
    show({ versions, preview: null, status: state.status === 'cloud.conflict' ? state.status : null });
    if (versions.length && state.open) await preview(versions[0], current);
  });
}

export function backUp(automatic: boolean, background = false) {
  const account = owner;
  const receipt = link;
  if (!account || !receipt || receipt.owner !== account) return;
  if (background && (!receipt.revision || state.open || document.hidden || !navigator.onLine)) return;
  if (!background && (!state.versions || (state.versions.length &&
      state.preview?.revision !== state.versions[0].revision))) return;
  const expected = background ? receipt.revision : state.versions?.[0]?.revision ?? null;
  return attempt(async current => {
    if (game.saveWarning || game.hasProtectedSave || game.offlineProgress !== null || !game.save().ok) {
      show({ status: 'cloud.localIssue' });
      return;
    }
    const record = game.checkpoint;
    if (!record || !current() || (background && record === lastRecord)) return;
    const encoded = await pack(record);
    const api = await import('./client');
    if (!current() || game.saveWarning ||
        (background && (!receipt.ready(game) || state.open || document.hidden || !navigator.onLine))) return;
    const revision = await api.write(account, expected, encoded, !background);
    if (!current()) return;
    if (!revision) {
      stop('cloud.conflict');
      show({ versions: null, preview: null });
      return;
    }
    lastRecord = record;
    if (!automatic) stop();
    else if ((!background || receipt.matches()) && game.checkpoint && receipt.advance(revision, game.checkpoint)) {
      show({ automatic: true });
    } else {
      stop('cloud.localIssue');
      return;
    }
    show({ status: 'cloud.saved' });
    if (state.open) {
      const versions = await api.versions(account);
      if (current()) {
        if (versions[0]?.revision !== revision) {
          stop('cloud.conflict');
          show({ versions, preview: null });
          if (versions.length) await preview(versions[0], current);
        } else {
          show({ versions, preview: { ...inspectCheckpoint(record), revision } });
        }
      }
    }
  });
}

export function restore(raw: string, automatic: boolean) {
  if (running) return;
  const newest = state.versions?.[0]?.revision;
  const canLink = newest && state.preview?.revision === newest && state.preview.raw === raw;
  try {
    if (!game.restoreCheckpoint(raw)) { show({ status: 'cloud.localIssue' }); return; }
    const linked = automatic && canLink && game.checkpoint && link?.advance(newest, game.checkpoint);
    show({ automatic: !!linked, status: automatic && canLink && !linked ? 'cloud.localIssue' : 'cloud.loaded' });
  } catch {
    show({ status: 'cloud.failed' });
  }
}
export function pauseUploads() { generation++; stop(); }

if (configured) {
  // Offline progress can commit a new checkpoint before Auth has loaded.
  // Capture the matching receipt first, but never send data until the
  // returning session independently identifies the same player.
  if (returningPlayer()) {
    try { link = new SaveLink(null, localStorage, localStorage.getItem(SAVE_KEY)); }
    catch { /* No automatic uploads if storage is blocked. */ }
  }
  game.subscribe(() => {
    if (link?.revision && game.saveWarning) stop('cloud.localIssue');
  });
  game.onCheckpoint((record, intent) => {
    if (intent === 'replace') { pauseUploads(); return; }
    if (!link?.revision) return;
    if (!link.matches() || !link.advance(link.revision, record)) { stop('cloud.localIssue'); return; }
    if (intent === 'manual') queueMicrotask(() => void backUp(true, true));
  });
  const resume = () => { if (!document.hidden && navigator.onLine) void refresh(); };
  window.addEventListener('online', () => {
    if (!document.hidden) void refresh()?.then(() => backUp(true, true));
  });
  document.addEventListener('visibilitychange', resume);
  window.setInterval(() => { if (link?.revision) void backUp(true, true); }, 60_000);
  if (callback !== null || returningPlayer()) setTimeout(() => void start(), 0);
}
