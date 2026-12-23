import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { upgradeBackup } from '../browser/upgradeBackup';
import { useSaveClipboard } from '../hooks/useSaveClipboard';
import { downloadBackup, MAX_BACKUP_BYTES } from '../browser/backup';
import { currentWorld, currentSim } from '../game/artifacts';
import { game } from '../game/runtime';
import { encodeSaveRecord, importSave } from '../game/saveCodec';
import { SaveFormatError } from '../game/saveValidation';
import { tr, translate } from '../i18n';
import { compactValue, message, type LocalizedText, type Message } from '../i18n/message';
import { Btn } from './ui/Btn';
import { Dialog } from './ui/Dialog';

function useSaveField(select: boolean) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus();
    if (select) ref.current?.select();
  }, [select]);
  return ref;
}

type Draft = { encoded: string; summary?: Message; error?: LocalizedText };

function preview(encoded: string): Draft {
  if (!encoded.trim()) return { encoded };
  try {
    const state = importSave(encoded);
    const world = currentWorld(state);
    const simulation = currentSim(state);
    const summary = state.resetFlag === 1
      ? message('gameHeader.importNextRun', { world, simulation })
      : message('gameHeader.importPreview', { world, simulation, clips: compactValue(state.clips) });
    return { encoded, summary };
  } catch (error) {
    return { encoded, error: error instanceof SaveFormatError ? error.localized : message('gameHeader.invalidSaveString') };
  }
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const field = useSaveField(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const revision = useRef(0);
  const [draft, setDraft] = useState<Draft>({ encoded: '' });
  const { encoded, summary, error } = draft;
  const [original, setOriginal] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  // A read only offers another source. It never fills the field, even if
  // the player has not yet started pasting or selecting their own file.
  useEffect(() => {
    let open = true;
    void upgradeBackup.read().then(raw => { if (open) setOriginal(raw); });
    return () => { open = false; };
  }, []);

  function previewOriginal(raw: string) {
    revision.current++;
    if (fileInput.current) fileInput.current.value = '';
    setDraft(preview(encodeSaveRecord(raw)));
  }

  async function readFile(file: File) {
    // A late read must never replace a newer paste or file selection.
    const request = ++revision.current;
    setDraft({ encoded: '' });
    if (file.size > MAX_BACKUP_BYTES) {
      setDraft({ encoded: '', error: message('gameHeader.backupTooLarge') });
      return;
    }
    try {
      const contents = await file.text();
      if (request !== revision.current) return;
      setDraft(contents.trim() ? preview(contents) : { encoded: '', error: message('gameHeader.invalidSaveString') });
    } catch {
      if (request === revision.current) setDraft({ encoded: '', error: message('gameHeader.backupReadFailed') });
    }
  }

  function confirmImport() {
    // A click queued before backgrounding must not cancel a pending return.
    if (game.offlineProgress !== null) return;
    if (!summary) { field.current?.focus(); return; }
    // Revalidate at the transaction boundary, including the cross-tab guard.
    try {
      const result = game.import(encoded);
      if (result.ok) onClose();
      else setDraft({ encoded, summary, error: result.detail ?? result.error });
    } catch (error) {
      setDraft({ encoded, error: error instanceof SaveFormatError ? error.localized : message('gameHeader.invalidSaveString') });
    }
  }

  return <Dialog title={tr('gameHeader.importSave2')} className="save-dialog" onClose={onClose}>
    <h2>{tr('gameHeader.importSave2')}</h2>
    <p>{tr('gameHeader.pasteTheStringFromAPreviousExport')}</p>
    <textarea ref={field} aria-label={tr('gameHeader.saveString')} value={encoded} rows={4}
      spellCheck={false} autoCapitalize="none" autoComplete="off"
      aria-invalid={!!error && !summary} aria-describedby="import-status"
      placeholder={tr('gameHeader.pasteSaveStringHere')}
      onChange={event => {
        revision.current++;
        if (fileInput.current) fileInput.current.value = '';
        setDraft(preview(event.target.value));
      }} />
    <div className="save-sources">
      <input ref={fileInput} type="file" accept=".txt,text/plain" aria-label={tr('gameHeader.backupFile')} aria-describedby="import-status"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file) void readFile(file);
        }} />
      {original && <div className="upgrade-backup">
        <Btn onClick={() => previewOriginal(original)}>{tr('gameHeader.previewUpgrade')}</Btn>
        <Btn title={tr('gameHeader.downloadUpgrade')} aria-label={tr('gameHeader.downloadUpgrade')}
          onClick={() => setBlocked(!downloadBackup(encodeSaveRecord(original)))}>
          <Download aria-hidden="true" size={16} />
        </Btn>
      </div>}
    </div>
    {blocked && <p role="alert">{tr('gameHeader.upgradeDownloadBlocked')}</p>}
    <div id="import-status" role="status">
      {error ? <span className="backup-error">{translate(error)}</span> : summary && translate(summary)}
    </div>
    <div className="save-actions">
      <Btn className="dialog-close" onClick={onClose}>{tr('gameHeader.cancel')}</Btn>
      <Btn variant="primary" onClick={confirmImport} disabled={!encoded.trim()}>{tr('gameHeader.import')}</Btn>
    </div>
  </Dialog>;
}

export interface ExportFallback { encoded: string; blocked: 'copy' | 'file' }
interface ExportProps extends ExportFallback { onClose: () => void; onCopied: () => void }

export function ExportDialog({ encoded, blocked, onClose, onCopied }: ExportProps) {
  const field = useSaveField(true);
  const clipboard = useSaveClipboard();
  const [manual, setManual] = useState(false);
  const instruction = manual ? tr('gameHeader.manualBackup')
    : blocked === 'file' ? tr('gameHeader.downloadBlocked')
    : tr('gameHeader.clipboardAccessWasBlockedCopyThisSaveString');

  function selectForBackup() {
    setManual(true);
    field.current?.focus();
    field.current?.select();
  }

  async function retryCopy() {
    const result = await clipboard.copy(encoded);
    if (result === 'copied') {
      onCopied();
      onClose();
    } else if (result === 'blocked') selectForBackup();
  }

  function retryDownload() {
    clipboard.cancel();
    if (!downloadBackup(encoded)) selectForBackup();
  }

  return <Dialog title={tr('gameHeader.exportSave2')} className="save-dialog" onClose={onClose}>
    <h2>{tr('gameHeader.exportSave2')}</h2>
    <p id="export-status" role="status">{instruction}</p>
    <textarea ref={field} aria-label={tr('gameHeader.exportedSaveString')} aria-describedby="export-status"
      value={encoded} readOnly rows={4} />
    <div className="save-actions">
      <Btn className="dialog-close" onClick={onClose}>{tr('console.close')}</Btn>
      <Btn onClick={retryDownload}>{tr('gameHeader.downloadBackup')}</Btn>
      <Btn variant="primary" onClick={retryCopy}>{tr('gameHeader.copy')}</Btn>
    </div>
  </Dialog>;
}
