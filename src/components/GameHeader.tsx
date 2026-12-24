import { getOtherSave, subscribeToOtherSave } from '../browser/upgradeBackup';
import { CompareSaves } from './CompareSaves';
import { configured } from '../cloud/config';
import { CloudSaves } from './CloudSaves';
import { openCloud } from '../cloud/sync';
import { downloadBackup } from '../browser/backup';
import { ImportDialog, ExportDialog, type ExportFallback } from './SaveDialogs';
import { tr, translate, getLocales, setLocale } from '../i18n';
import { useLocale } from '../i18n/react';
import { useCallback, useEffect, useState, useRef, useSyncExternalStore } from 'react';
import { THEMES, getTheme, setTheme, subscribeTheme } from '../browser/theme';
import { DENSITIES, getDensity, setDensity, subscribeDensity } from '../browser/density';
import { Cloud, SlidersHorizontal, History, Map as MapIcon, MoreVertical, Paperclip, RotateCcw, Save, Upload, Download, Copy, FileWarning, RefreshCw, Columns2 } from 'lucide-react';
import { game } from '../game/runtime';
import { subscribeToUpdate, updateReady } from '../pwa';
import { useSaveClipboard } from '../hooks/useSaveClipboard';
import { ClipTotal } from './ui/ClipTotal';
import { artifactMapUnlocked } from '../game/artifacts';
import type { DisplaySnapshot } from '../store/useGameStore';
import { Btn } from './ui/Btn';
import { ArtifactsDropdown } from './panels/ArtifactsPanel';
import { DisplaySettings } from './DisplaySettings';
import { ChangelogModal } from './ChangelogModal';

const subscribeToSave = (notify: () => void) => game.subscribe(notify);
const getSaveWarning = () => game.saveWarning;

export function GameHeader({ snap }: { snap: DisplaySnapshot }) {
  const locale = useLocale();
  const canUpdate = useSyncExternalStore(subscribeToUpdate, updateReady);
  const other = useSyncExternalStore(subscribeToOtherSave, getOtherSave);
  const [comparison, setComparison] = useState<'new' | 'open' | 'seen'>('new');
  const saveWarning = useSyncExternalStore(subscribeToSave, getSaveWarning);
  const density = useSyncExternalStore(subscribeDensity, getDensity);
  const theme = useSyncExternalStore(subscribeTheme, getTheme);
  const [showImport, setShowImport] = useState(false);
  const [exportCopied, setExportCopied] = useState(false);
  const [saveConfirmed, setSaveConfirmed] = useState(false);
  const [fallback, setFallback] = useState<ExportFallback | null>(null);
  const clipboard = useSaveClipboard();
  const [showArtifactMap, setShowArtifactMap] = useState(false);
  const closeArtifactMap = useCallback(() => setShowArtifactMap(false), []);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const closeChangelog = useCallback(() => setShowChangelog(false), []);
  // An update arriving mid-tap must not move any existing target, especially Reset.
  const [menu, setMenu] = useState<'closed' | 'standard' | 'update'>('closed');
  const showTopMenu = menu !== 'closed';
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const saveFeedbackTimeoutRef = useRef<number | null>(null);
  const copyFeedbackTimeoutRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (saveFeedbackTimeoutRef.current !== null) window.clearTimeout(saveFeedbackTimeoutRef.current);
    if (copyFeedbackTimeoutRef.current !== null) window.clearTimeout(copyFeedbackTimeoutRef.current);
  }, []);

  const closeMenu = useCallback(() => {
    setMenu('closed');
    headerMenuRef.current?.querySelector<HTMLButtonElement>('[data-header-actions]')?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!showTopMenu) return;
    const outside = (event: PointerEvent | FocusEvent) => {
      if (!headerMenuRef.current?.contains(event.target as Node)) setMenu('closed');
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
  const saved = saveConfirmed && !saveWarning;
  const suggestComparison = other?.notify && comparison === 'new';
  const saveLabel = saved ? tr("gameHeader.gameSaved") : tr("gameHeader.saveGame");

  function handleReset() {
    if (!confirm(tr("gameHeader.resetAllProgressIncludingPrestigeAndArtifactsThis"))) return;
    setShowArtifactMap(false);
    const result = game.resetAll();
    if (!result.ok) window.alert(translate(result.detail ?? result.error));
  }

  function handleSave(): boolean {
    const result = game.save('manual');
    if (!result.ok) {
      setSaveConfirmed(false);
      window.alert(translate(result.detail ?? result.error));
      return false;
    }
    setSaveConfirmed(true);
    if (saveFeedbackTimeoutRef.current !== null) {
      window.clearTimeout(saveFeedbackTimeoutRef.current);
    }
    saveFeedbackTimeoutRef.current = window.setTimeout(() => {
      setSaveConfirmed(false);
      saveFeedbackTimeoutRef.current = null;
    }, 1600);
    return true;
  }

  function loadUpdate() {
    closeMenu();
    if (!updateReady() || game.offlineProgress !== null) return;
    if (handleSave()) window.location.reload();
  }

  function showCopied() {
    setExportCopied(true);
    if (copyFeedbackTimeoutRef.current !== null) window.clearTimeout(copyFeedbackTimeoutRef.current);
    copyFeedbackTimeoutRef.current = window.setTimeout(() => {
      setExportCopied(false);
      copyFeedbackTimeoutRef.current = null;
    }, 1800);
  }

  function download(encoded: string) {
    clipboard.cancel();
    if (!downloadBackup(encoded)) setFallback({ encoded, blocked: 'file' });
  }

  async function handleExport(destination: 'copy' | 'file' = 'copy') {
    setExportCopied(false);
    const encoded = game.tryExport();
    if (!encoded) {
      clipboard.cancel();
      setSaveConfirmed(false);
      // The sticky menu can be opened several screens below the warning.
      // Bring it into view for this explicit action. Autosaves never scroll.
      window.scrollTo(0, 0);
      return;
    }
    if (destination === 'file') return download(encoded);
    const result = await clipboard.copy(encoded);
    if (result === 'copied') showCopied();
    else if (result === 'blocked') setFallback({ encoded, blocked: 'copy' });
  }

  function openComparison() {
    closeMenu();
    setShowArtifactMap(false);
    setComparison('open');
  }

  function openImport() {
    setShowArtifactMap(false);
    closeMenu();
    setShowImport(true);
  }

  const updateAction = showTopMenu && (
    <button type="button" className="header-action-menu-item load-update" disabled={!canUpdate} onClick={loadUpdate}>
      <RefreshCw aria-hidden="true" size={15} />
      <span>{tr('gameHeader.loadUpdate')}</span>
    </button>
  );

  return (
    <>
      <header className="app-header">
        <h1 className="app-header-title" aria-label={tr("gameHeader.paperclips")} title={tr("gameHeader.paperclips")}>
          <Paperclip size={22} aria-hidden="true" />
          <span>{tr('gameHeader.paperclips')}</span>
        </h1>
        <ClipTotal clips={snap.clips} />
        <div className="app-header-right">
          <Btn
            className={saved ? 'header-save-btn is-saved' : 'header-save-btn'}
            variant={saveWarning ? 'danger' : 'default'}
            onClick={handleSave}
            title={saveWarning ? translate(saveWarning) : saveLabel}
            aria-label={saveLabel}
            aria-describedby={saveWarning ? 'save-warning-text' : undefined}
          >
            {saveWarning ? <FileWarning size={16} aria-hidden="true" /> : <Save size={16} />}
          </Btn>
          {artifactsUnlocked && (
            <Btn
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true });
                setMenu('closed');
                setShowArtifactMap(open => !open);
              }}
              title={tr("gameHeader.artifactMap")}
              aria-label={tr("gameHeader.artifactMap")}
              aria-haspopup="dialog"
              aria-expanded={showArtifactMap}
              variant={showArtifactMap ? 'primary' : 'default'}
            >
              <MapIcon size={16} />
            </Btn>
          )}
          <div className="header-menu-wrap" ref={headerMenuRef}>
            <Btn
              onClick={() => {
                clipboard.cancel();
                setShowArtifactMap(false);
                setMenu(showTopMenu ? 'closed' : canUpdate ? 'update' : 'standard');
              }}
              title={canUpdate ? tr('gameHeader.updateReady') : tr('gameHeader.moreActions')}
              className={canUpdate ? 'update-ready' : undefined}
              aria-label={tr("gameHeader.moreActions")}
              aria-expanded={showTopMenu}
              aria-controls={showTopMenu ? 'header-actions' : undefined}
              data-header-actions
            >
              <MoreVertical size={17} />
            </Btn>
            {showTopMenu && (
              <div id="header-actions" className="header-action-menu" role="group" tabIndex={-1}
                aria-label={tr("gameHeader.moreActions")}>
                {menu === 'update' && updateAction}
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
                  onClick={() => { closeMenu(); void handleExport('file'); }}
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
                {configured && <button type="button" className="header-action-menu-item" aria-haspopup="dialog"
                  onClick={() => { closeMenu(); openCloud(); }}>
                  <Cloud size={15} aria-hidden="true" />
                  <span>{tr('cloud.title')}</span>
                </button>}
                <button type="button" className="header-action-menu-item" aria-haspopup="dialog"
                  onClick={() => { closeMenu(); setSettingsOpen(true); }}>
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>{tr('settings.title')}</span>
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
                {getLocales().length > 1 && <label className="header-preference language-setting">
                  <span>{tr('language.title')}</span>
                  <select aria-label={tr('language.choose')} value={locale}
                    onChange={event => setLocale(event.target.value)}>
                    {getLocales().map(option => <option key={option.locale} value={option.locale} lang={option.locale}>
                      {option.name}
                    </option>)}
                  </select>
                </label>}
                <label className="header-preference theme-setting">
                  <span>{tr('theme.title')}</span>
                  <select value={theme} onChange={event => setTheme(event.target.value)}>
                    {THEMES.map(value => <option key={value} value={value}>{tr(`theme.${value}`)}</option>)}
                  </select>
                </label>
                {/* A late update stays within reach without displacing any menu control. */}
                {menu === 'standard' && canUpdate && updateAction}
                <div className="header-credits" role="note">
                  <p>
                    {tr('gameLayout.basedOn')}{' '}
                    <a tabIndex={0} href="https://www.decisionproblem.com/paperclips/" target="_blank" rel="noopener noreferrer">
                      {tr('gameLayout.universalPaperclips')}
                    </a>{' '}
                    {tr('gameLayout.byFrankLantzAmpNyuGameCenterAll')}
                  </p>
                  <p>
                    {tr('language.chineseCredit')} ·{' '}
                    <a tabIndex={0} href="https://github.com/CLOT-LIU/paperclips/commit/22de9bb8b467b85f19451a51870e86cec9917146" target="_blank" rel="noopener noreferrer">
                      CLOT-LIU
                    </a>
                  </p>
                  <div>
                    <a tabIndex={0} href="https://github.com/vrrdnt/paperclips" target="_blank" rel="noopener noreferrer">
                      {tr('gameLayout.vrrdntPaperclips')}
                    </a>
                    <a tabIndex={0} href={locale === 'zh-Hans' ? '/privacy.zh-Hans.html' : '/privacy.html'}>
                      {tr('gameLayout.privacyPolicy')}
                    </a>
                  </div>
                </div>
                {other && <button type="button" className="header-action-menu-item"
                  aria-haspopup="dialog" onClick={openComparison}>
                  <Columns2 aria-hidden="true" size={15} />
                  <span>{tr('recovery.compare')}</span>
                </button>}
              </div>
            )}
          </div>
        </div>
      </header>

      {saveWarning && (
        <div role="alert" className="save-warning">
          <span id="save-warning-text">{translate(saveWarning)}</span>
          {game.hasProtectedSave ? <Btn onClick={() => {
            const original = game.exportProtectedSave();
            if (original) download(original);
          }}>{tr('gameHeader.downloadStoredSave')}</Btn> : game.canExport && <Btn onClick={() => void handleExport()}>
            {exportCopied ? tr('gameHeader.saveCopied') : tr('gameHeader.exportSave')}
          </Btn>}
          {suggestComparison && <Btn aria-haspopup="dialog" onClick={openComparison}>{tr('recovery.compare')}</Btn>}
        </div>
      )}

      {!saveWarning && suggestComparison && (
        <div role="status" className="save-warning recovery-notice">
          <span>{tr('recovery.found')}</span>
          <Btn aria-haspopup="dialog" onClick={openComparison}>{tr('recovery.compare')}</Btn>
        </div>
      )}
      {other && comparison === 'open' && <CompareSaves copies={other.copies} current={snap}
        download={download} onClose={() => setComparison('seen')} />}
      {exportCopied && !saveWarning && <div className="backup-notice" role="status">{tr('gameHeader.saveCopied')}</div>}
      {artifactsUnlocked && showArtifactMap && (
        <ArtifactsDropdown prestigeU={snap.prestigeU} prestigeS={snap.prestigeS}
          completedMapCells={snap.completedMapCells} collectedArtifacts={snap.collectedArtifacts}
          activeArtifacts={snap.activeArtifacts} usedArtifactTriggers={snap.usedArtifactTriggers}
          usedRunArtifactTriggers={snap.usedRunArtifactTriggers} onClose={closeArtifactMap} />
      )}
      {showImport && <ImportDialog onClose={() => setShowImport(false)} />}
      {fallback && <ExportDialog {...fallback} onCopied={showCopied} onClose={() => setFallback(null)} />}

      {configured && <CloudSaves current={snap} />}
      {settingsOpen && <DisplaySettings onClose={() => setSettingsOpen(false)} />}
      {showChangelog && <ChangelogModal onClose={closeChangelog} />}
    </>
  );
}
