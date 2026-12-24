import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { upgradeBackup, type SavedCopy } from '../browser/upgradeBackup';
import { currentSim, currentWorld } from '../game/artifacts';
import { game } from '../game/runtime';
import { encodeSaveRecord, parseSave, serializeSave } from '../game/saveCodec';
import { SaveFormatError } from '../game/saveValidation';
import type { GameState } from '../game/state';
import { getLocale, tr, translate } from '../i18n';
import { groupedValue, type LocalizedText } from '../i18n/message';
import { Btn } from './ui/Btn';
import { Dialog } from './ui/Dialog';

type Progress = Pick<GameState, 'clips' | 'prestigeU' | 'prestigeS' | 'resetFlag'>;

export function Details({ state }: { state: Progress }) {
  const unit = state.clips === 1 ? tr('gameHeader.clip') : tr('gameHeader.clips2');
  return <>
    <strong>{tr('gameHeader.clips', { clips: groupedValue(state.clips), unit })}</strong>
    {tr('artifacts.coordinates', { world: currentWorld(state), simulation: currentSim(state) })}
    {state.resetFlag === 1 && <div>{tr('recovery.nextRun')}</div>}
  </>;
}

interface Props {
  current: Progress;
  copies: SavedCopy[];
  onClose: () => void;
  download: (encoded: string) => void;
}

export function CompareSaves({ current, copies, download, onClose }: Props) {
  const [selected, setSelected] = useState(0);
  const { name, raw } = copies[selected] ?? copies[0];
  const [error, setError] = useState<LocalizedText | null>(null);
  const other = useMemo(() => {
    try { return parseSave(raw); }
    catch { return null; }
  }, [raw]);
  const locale = getLocale();
  const date = useMemo(() => {
    if (!other?.savedAt) return null;
    const saved = new Date(other.savedAt);
    if (!Number.isFinite(saved.getTime())) return null;
    return { iso: saved.toISOString(), text: saved.toLocaleString(locale) };
  }, [other, locale]);

  function downloadCurrent() {
    const encoded = game.tryExport();
    if (encoded) download(encoded);
    else setError(game.saveWarning);
  }

  function swap() {
    if (!other || game.offlineProgress !== null || !confirm(tr('recovery.confirm'))) return;
    try {
      // Capture live progress, including changes since the last autosave.
      // Only switch the recovery slot once the normal import has succeeded.
      const previous = serializeSave(game.state, 0);
      const result = game.import(encodeSaveRecord(raw));
      if (!result.ok) { setError(result.detail ?? result.error); return; }
      upgradeBackup.keepPrevious(previous, raw);
      onClose();
    } catch (reason) {
      setError(reason instanceof SaveFormatError ? reason.localized : tr('gameHeader.invalidSaveString'));
    }
  }

  return <Dialog title={tr('recovery.compare')} className="save-dialog" onClose={onClose}>
    <h2>{tr('recovery.compare')}</h2>
    <p>{tr('recovery.explain')}</p>
    <div className="save-comparison">
      <div className="save-option">
        <div>
          <h3>{tr('recovery.now')}</h3>
          <Details state={current} />
        </div>
        <Btn title={tr('recovery.downloadNow')} aria-label={tr('recovery.downloadNow')} onClick={downloadCurrent}>
          <Download aria-hidden="true" size={16} />
        </Btn>
      </div>
      <div className="save-option">
        <div>
          {copies.length > 1 ? <select aria-label={tr('recovery.choose')} value={selected}
            onChange={event => { setSelected(event.currentTarget.selectedIndex); setError(null); }}>
            {copies.map((copy, i) => <option key={copy.name} value={i}>{tr(`recovery.${copy.name}`)}</option>)}
          </select> : <h3>{tr(name === 'original' ? 'recovery.original' : 'recovery.other')}</h3>}
          <div aria-live="polite">
            {other ? <Details state={other.state} /> : tr('recovery.unreadable')}
            {date && <time dateTime={date.iso}>{date.text}</time>}
          </div>
        </div>
        <Btn title={tr('recovery.downloadOther')} aria-label={tr('recovery.downloadOther')}
          onClick={() => download(encodeSaveRecord(raw))}>
          <Download aria-hidden="true" size={16} />
        </Btn>
      </div>
    </div>
    {error && <p role="alert">{translate(error)}</p>}
    <div className="save-actions">
      <Btn className="dialog-close" variant="primary" onClick={() => {
        upgradeBackup.reviewed();
        onClose();
      }}>{tr('recovery.keep')}</Btn>
      <Btn onClick={swap} disabled={!other}>{tr('recovery.import')}</Btn>
    </div>
  </Dialog>;
}
