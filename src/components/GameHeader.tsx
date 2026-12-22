import { downloadBackup } from '../browser/backup';
import { ImportDialog, ExportDialog } from './SaveDialogs';
import { tr, translate, getLocale, getLocales, setLocale } from '../i18n';
import { useLocale } from '../i18n/react';
import { useCallback, useEffect, useState, useRef, useSyncExternalStore } from 'react';
import { THEMES, getTheme, setTheme, subscribeTheme } from '../browser/theme';
import { DENSITIES, getDensity, setDensity, subscribeDensity } from '../browser/density';
import { History, Map as MapIcon, MoreVertical, Paperclip, RotateCcw, Save, Upload, Download, Copy } from 'lucide-react';
import { game } from '../game/runtime';
import { copyText } from '../browser/clipboard';
import { localizedCompact as spellf } from '../i18n';
import { autonomousMinutes, needsCentralCoordination } from '../game/autonomy';
import { artifactMapUnlocked } from '../game/artifacts';
import type { DisplaySnapshot } from '../store/useGameStore';
import { Btn } from './ui/Btn';
import { ArtifactsDropdown } from './panels/ArtifactsPanel';
import { ChangelogModal } from './ChangelogModal';

const subscribeToSave = (notify: () => void) => game.subscribe(notify);
const getSaveWarning = () => game.saveWarning;

export function GameHeader({ snap }: { snap: DisplaySnapshot }) {
  useLocale();
  const saveWarning = useSyncExternalStore(subscribeToSave, getSaveWarning);
  const density = useSyncExternalStore(subscribeDensity, getDensity);
  const theme = useSyncExternalStore(subscribeTheme, getTheme);
  const [showImport, setShowImport] = useState(false);
  const [exportCopied, setExportCopied] = useState(false);
  const [saveConfirmed, setSaveConfirmed] = useState(false);
  const [exportText, setExportText] = useState('');
  const [showArtifactMap, setShowArtifactMap] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [showTopMenu, setShowTopMenu] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const saveFeedbackTimeoutRef = useRef<number | null>(null);
  const copyFeedbackTimeoutRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (saveFeedbackTimeoutRef.current !== null) window.clearTimeout(saveFeedbackTimeoutRef.current);
    if (copyFeedbackTimeoutRef.current !== null) window.clearTimeout(copyFeedbackTimeoutRef.current);
  }, []);

  const closeMenu = useCallback(() => {
    setShowTopMenu(false);
    headerMenuRef.current?.querySelector<HTMLButtonElement>('[data-header-actions]')?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!showTopMenu) return;
    const outside = (event: PointerEvent | FocusEvent) => {
      if (!headerMenuRef.current?.contains(event.target as Node)) setShowTopMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [showTopMenu, closeMenu]);

  const artifactsUnlocked = artifactMapUnlocked(snap);
  const clipUnit = snap.clips === 1 ? tr('gameHeader.clip') : tr('gameHeader.clips2');

  function handleReset() {
    if (!confirm(tr("gameHeader.resetAllProgressIncludingPrestigeAndArtifactsThis"))) return;
    setShowArtifactMap(false);
    const result = game.resetAll();
    if (!result.ok) window.alert(translate(result.detail ?? result.error));
  }

  function handleSave() {
    const result = game.save('manual');
    if (!result.ok) {
      setSaveConfirmed(false);
      window.alert(translate(result.detail ?? result.error));
      return;
    }
    setSaveConfirmed(true);
    if (saveFeedbackTimeoutRef.current !== null) {
      window.clearTimeout(saveFeedbackTimeoutRef.current);
    }
    saveFeedbackTimeoutRef.current = window.setTimeout(() => {
      setSaveConfirmed(false);
      saveFeedbackTimeoutRef.current = null;
    }, 1600);
  }

  function showCopied() {
    setExportCopied(true);
    if (copyFeedbackTimeoutRef.current !== null) window.clearTimeout(copyFeedbackTimeoutRef.current);
    copyFeedbackTimeoutRef.current = window.setTimeout(() => {
      setExportCopied(false);
      copyFeedbackTimeoutRef.current = null;
    }, 1800);
  }

  async function handleExport() {
    const encoded = game.export();
    if (await copyText(encoded)) showCopied();
    else setExportText(encoded);
  }

  function openImport() {
    setShowArtifactMap(false);
    closeMenu();
    setShowImport(true);
  }

  return (
    <>
      <header className="app-header">
        <h1 className="app-header-title" aria-label={tr("gameHeader.paperclips")} title={tr("gameHeader.paperclips")}>
          <Paperclip size={22} aria-hidden="true" />
          <span>{tr('gameHeader.paperclips')}</span>
        </h1>
        <div className="header-clip-count" aria-label={tr("gameHeader.clips", { clips: spellf(snap.clips), unit: clipUnit })}>
          <span className="header-clip-number">{spellf(snap.clips)}</span>
          <span className="header-clip-unit">{clipUnit}</span>
        </div>
        <div className="app-header-right">
          <Btn
            className={saveConfirmed ? 'header-save-btn is-saved' : 'header-save-btn'}
            onClick={handleSave}
            title={saveConfirmed ? tr("gameHeader.gameSaved") : tr("gameHeader.saveGame")}
            aria-label={saveConfirmed ? tr("gameHeader.gameSaved") : tr("gameHeader.saveGame")}
          >
            <Save size={16} />
          </Btn>
          {artifactsUnlocked && (
            <div className="artifact-header-wrap">
              <Btn
                onClick={() => { setShowTopMenu(false); setShowArtifactMap(open => !open); }}
                title={tr("gameHeader.artifactMap")}
                aria-label={tr("gameHeader.artifactMap")}
                aria-haspopup="dialog"
                aria-expanded={showArtifactMap}
                variant={showArtifactMap ? 'primary' : 'default'}
              >
                <MapIcon size={16} />
              </Btn>
              {showArtifactMap && (
                <ArtifactsDropdown snap={snap} onClose={() => setShowArtifactMap(false)} />
              )}
            </div>
          )}
          <div className="header-menu-wrap" ref={headerMenuRef}>
            <Btn
              onClick={() => { setShowArtifactMap(false); setShowTopMenu(open => !open); }}
              title={tr("gameHeader.moreActions")}
              aria-label={tr("gameHeader.moreActions")}
              aria-expanded={showTopMenu}
              aria-controls={showTopMenu ? 'header-actions' : undefined}
              data-header-actions
            >
              <MoreVertical size={17} />
            </Btn>
            {showTopMenu && (
              <div id="header-actions" className="header-action-menu" role="group" aria-label={tr("gameHeader.moreActions")}>
                <button
                  type="button"
                  className="header-action-menu-item"
                  onClick={() => { closeMenu(); void handleExport(); }}
                >
                  <Copy size={14} />
                  <span>{tr('gameHeader.exportSave')}</span>
                </button>
                <button
                  type="button"
                  className="header-action-menu-item"
                  onClick={() => { closeMenu(); downloadBackup(game.export()); }}
                >
                  <Download size={14} />
                  <span>{tr('gameHeader.downloadBackup')}</span>
                </button>
                <button
                  type="button"
                  className="header-action-menu-item"
                  onClick={openImport}
                  aria-haspopup="dialog"
                >
                  <Upload size={14} />
                  <span>{tr("gameHeader.importSave")}</span>
                </button>
                <button
                  type="button"
                  className="header-action-menu-item"
                  aria-haspopup="dialog"
                  onClick={() => { closeMenu(); setShowArtifactMap(false); setShowChangelog(true); }}
                >
                  <History size={14} />
                  <span>{tr("changelogModal.changelog")}</span>
                </button>
                <button
                  type="button"
                  className="header-action-menu-item is-danger"
                  onClick={() => { closeMenu(); handleReset(); }}
                >
                  <RotateCcw size={14} />
                  <span>{tr("gameHeader.resetGame")}</span>
                </button>
                <label className="header-preference density-setting">
                  <span>{tr('density.title')}</span>
                  <select value={density} onChange={event => setDensity(event.target.value)}>
                    {DENSITIES.map(value => <option key={value} value={value}>{tr(`density.${value}`)}</option>)}
                  </select>
                </label>
                <label className="header-preference theme-setting">
                  <span>{tr('theme.title')}</span>
                  <select value={theme} onChange={event => setTheme(event.target.value)}>
                    {THEMES.map(value => <option key={value} value={value}>{tr(`theme.${value}`)}</option>)}
                  </select>
                </label>
                {getLocales().length > 1 && <label className="header-preference language-setting">
                  <span>{tr('language.title')}</span>
                  <select aria-label={tr('language.choose')} value={getLocale()}
                    onChange={event => setLocale(event.target.value)}>
                    {getLocales().map(option => <option key={option.locale} value={option.locale} lang={option.locale}>
                      {option.name}
                    </option>)}
                  </select>
                </label>}
                <p className="header-idle-note" role="note">
                  {needsCentralCoordination(snap) ? tr("gameHeader.centralCoordinationRequiredOfflineProgressIsPausedOpen") : autonomousMinutes(snap) ? tr("gameHeader.openBrowserTabsContinueRunningClosedSessionsAnd", { snap: autonomousMinutes(snap) }) : tr("gameHeader.openBrowserTabsContinueRunningUnlockAutonomousRoutines")}
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      {saveWarning && (
        <div role="alert" className="save-warning">
          <span>{translate(saveWarning)}</span>
          <Btn onClick={() => void handleExport()}>
            {exportCopied ? tr('gameHeader.saveCopied') : tr('gameHeader.exportSave')}
          </Btn>
        </div>
      )}

      {exportCopied && !saveWarning && <div className="backup-notice" role="status">{tr('gameHeader.saveCopied')}</div>}
      {showImport && <ImportDialog onClose={() => setShowImport(false)} />}
      {exportText && <ExportDialog encoded={exportText} onCopied={showCopied} onClose={() => setExportText('')} />}

      {showChangelog && <ChangelogModal onClose={() => setShowChangelog(false)} />}
    </>
  );
}
