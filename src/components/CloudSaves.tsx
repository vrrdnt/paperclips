import { useState, useSyncExternalStore } from 'react';
import { settings } from '../cloud/config';
import * as sync from '../cloud/sync';
import { game } from '../game/runtime';
import { tr } from '../i18n';
import { useLocale } from '../i18n/react';
import type { DisplaySnapshot } from '../store/useGameStore';
import { Details } from './CompareSaves';
import { Btn } from './ui/Btn';
import { Dialog } from './ui/Dialog';

function Login({ busy, sent }: { busy: boolean; sent: boolean }) {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  return <>
    <p>{tr('cloud.intro')}</p>
    {settings.google && <Btn full disabled={busy} onClick={() => void sync.signIn()}>{tr('cloud.google')}</Btn>}
    {settings.email && <form onSubmit={e => {
      e.preventDefault();
      if (!busy) void sync.signIn(email, token);
    }}>
      <label>{tr('cloud.email')}
        <input type="email" required autoComplete="email" value={email} readOnly={sent}
          onChange={e => setEmail(e.currentTarget.value)} />
      </label>
      {sent && <label>{tr('cloud.code')}
        <input required inputMode="numeric" autoComplete="one-time-code" maxLength={12} pattern="[0-9]+"
          value={token} onChange={e => setToken(e.currentTarget.value)} />
      </label>}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {sent ? tr('cloud.verify') : tr('cloud.send')}
      </button>
      {sent && <Btn disabled={busy} onClick={() => { setToken(''); sync.changeEmail(); }}>
        {tr('gameHeader.cancel')}
      </Btn>}
    </form>}
    {!settings.google && !settings.email && <p>{tr('cloud.unavailable')}</p>}
  </>;
}

type Props = { current: DisplaySnapshot };

function Transfers({ current }: Props) {
  const { preview, versions, automatic, busy, email } = sync.snapshot();
  const locale = useLocale();
  const [auto, setAuto] = useState(false);
  const latest = preview && preview.revision === versions?.[0]?.revision;
  const locked = busy || !!game.saveWarning || game.offlineProgress !== null;
  return <>
    <p>{email}</p>
    <div className="save-comparison">
      <div className="save-option"><div>
        <h3>{tr('cloud.device')}</h3>
        <Details state={current} />
      </div></div>
      {!!versions?.length && <div className="save-option"><div>
        <select aria-label={tr('cloud.history')} value={preview?.revision ?? ''} disabled={busy}
          onChange={event => void sync.inspect(versions[event.currentTarget.selectedIndex])}>
          {versions.map(v => <option key={v.revision} value={v.revision}>
            {v.slot === 0 ? tr('cloud.current') : tr('cloud.earlier')} · {new Date(v.receivedAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}
          </option>)}
        </select>
        {preview && <Details state={preview.state} />}
      </div></div>}
    </div>
    {versions?.length === 0 && <p>{tr('cloud.empty')}</p>}
    {automatic ? <div className="save-actions">
      <Btn onClick={sync.pauseUploads} disabled={busy}>{tr('cloud.pause')}</Btn>
    </div> : (latest || versions?.length === 0) && <label className="cloud-opt">
      <input type="checkbox" checked={auto} disabled={busy} onChange={e => setAuto(e.currentTarget.checked)} />
      {tr('cloud.auto')}
    </label>}
    {preview && !latest && <p>{tr('cloud.paused')}</p>}
    <div className="save-actions">
      {(latest || versions?.length === 0) && <Btn disabled={locked} variant={latest ? 'default' : 'primary'} onClick={() => {
        if (!latest || confirm(tr('cloud.confirmUpload'))) void sync.backUp(auto || automatic);
      }}>{latest ? tr('cloud.replace') : tr('cloud.upload')}</Btn>}
      {preview && <Btn disabled={locked} onClick={() => {
        if (confirm(tr('cloud.confirmLoad'))) sync.restore(preview.raw, auto || automatic);
      }}>{tr('cloud.load')}</Btn>}
      <Btn disabled={busy} onClick={() => void sync.refresh()}>{tr('cloud.refresh')}</Btn>
    </div>
    <details>
      <summary>{tr('cloud.account')}</summary>
      <div className="save-actions">
        <Btn disabled={busy} onClick={() => void sync.signOut(false)}>{tr('cloud.signOut')}</Btn>
        <Btn variant="danger" disabled={busy} onClick={() => {
          if (confirm(tr('cloud.confirmDelete'))) void sync.signOut(true);
        }}>{tr('cloud.remove')}</Btn>
      </div>
    </details>
  </>;
}

export function CloudSaves({ current }: Props) {
  const state = useSyncExternalStore(sync.subscribe, sync.snapshot);
  const locale = useLocale();
  if (!state.open) {
    if (state.status !== 'cloud.conflict' && !(state.automatic && state.status === 'cloud.failed')) return null;
    return <div className="save-warning recovery-notice" role="status">
      <span>{tr(state.status)}</span>
      <Btn aria-haspopup="dialog" onClick={sync.openCloud}>{tr('cloud.title')}</Btn>
    </div>;
  }
  const undo = game.beforeRestore;
  return <Dialog title={tr('cloud.title')} className="save-dialog cloud-dialog" onClose={sync.closeCloud}>
    <div className="dialog-heading">
      <h2>{tr('cloud.title')}</h2>
      <Btn className="dialog-close" onClick={sync.closeCloud}>{tr('console.close')}</Btn>
    </div>
    {state.email ? <Transfers key={state.email} current={current} /> :
      <Login busy={state.busy} sent={state.codeSent} />}
    <p className="cloud-message" role="status">
      {state.busy ? tr('cloud.busy') : state.status && tr(state.status)}
    </p>
    {undo && <Btn disabled={state.busy || !!game.saveWarning} onClick={() => {
      if (confirm(tr('cloud.confirmLoad'))) sync.restore(undo, false);
    }}>{tr('cloud.undo')}</Btn>}
    <p><a href={locale === 'zh-Hans' ? '/privacy.zh-Hans.html' : '/privacy.html'}>
      {tr('gameLayout.privacyPolicy')}
    </a></p>
  </Dialog>;
}
