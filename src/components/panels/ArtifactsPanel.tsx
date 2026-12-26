import { memo, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, Compass, Filter, Gem, MapPinned, X, ZoomIn } from 'lucide-react';
import { useGraphics } from '../../browser/display';
import { searchText, tr, translate } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { game } from '../../game/runtime';
import { activateArtifact, deactivateArtifact } from '../../game/actions';
import {
  ARTIFACTS, MAX_ACTIVE_ARTIFACTS, canUseArtifact, currentSim, currentWorld, type ArtifactDef,
} from '../../game/artifacts';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { ArtifactGlyph } from '../ui/ArtifactGlyph';
import { Btn } from '../ui/Btn';
import { Dialog, DialogSearch } from '../ui/Dialog';
import { ArtifactMap } from './ArtifactMap';

type Props = Pick<DisplaySnapshot, 'prestigeU' | 'prestigeS' | 'completedMapCells' |
  'collectedArtifacts' | 'activeArtifacts' | 'usedArtifactTriggers' | 'usedRunArtifactTriggers'> & {
  onClose: () => void;
};

function ArtifactPreview({ item, inventory, spent, onClose }: {
  item: ArtifactDef; inventory: Props; spent: boolean; onClose: () => void;
}) {
  const graphics = useGraphics();
  const name = translate(item.name);
  const status = inventory.collectedArtifacts.includes(item.id) ? 'artifactsPanel.collected'
    : canUseArtifact(inventory, item.id) ? 'artifactsPanel.currentWorldOnly' : 'artifactsPanel.uncollected';
  return <Dialog className="artifact-preview" title={name} onClose={onClose}>
    <div className="dialog-heading">
      <div>
        <span>{tr(item.kind === 'alien' ? 'artifactsPanel.alien' : 'artifactsPanel.compression')}</span>
        <h2>{name}</h2>
      </div>
      <button type="button" className="artifact-close" aria-label={tr('console.close')} onClick={onClose}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
    {graphics && <div className="artifact-exhibit">
      <ArtifactGlyph id={item.id} size={180} />
    </div>}
    <p>{translate(item.effect)}</p>
    <div className="artifact-provenance">
      <strong>{tr('artifactsPanel.worldSim', { world: item.world, sim: item.sim })}</strong>
      <span>{tr(status)}</span>
      {inventory.activeArtifacts.includes(item.id) && <span>{tr('artifactsPanel.active')}</span>}
      {spent && <span>{tr('artifactsPanel.spent')}</span>}
    </div>
  </Dialog>;
}

// Only changes to the inventory and location affect this dialog. The display
// store preserves the identities of these lists across ordinary game ticks.
export const ArtifactsDropdown = memo(function ArtifactsDropdown(props: Props) {
  const locale = useLocale();
  const [view, setView] = useState<'list' | 'map'>('list');
  const [filter, setFilter] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const [preview, setPreview] = useState<ArtifactDef | null>(null);
  const id = useId();
  const listTab = useRef<HTMLButtonElement>(null);
  const mapTab = useRef<HTMLButtonElement>(null);
  const activeFilter = useRef<HTMLButtonElement>(null);
  const world = currentWorld(props);
  const sim = currentSim(props);
  const active = new Set(props.activeArtifacts);
  const spent = new Set([...props.usedArtifactTriggers, ...props.usedRunArtifactTriggers]);
  const available = ARTIFACTS.filter(item => canUseArtifact(props, item.id));
  const searchable = available.length > 8;
  const query = searchText(filter, locale).trim();
  const filtered = !searchable ? available : available.filter(item => {
    if (activeOnly && !active.has(item.id)) return false;
    return !query || searchText(`${translate(item.name)} ${translate(item.effect)}`, locale).includes(query);
  });

  function navigateTabs(event: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'list' : event.key === 'End' ? 'map' : view === 'list' ? 'map' : 'list';
    setView(next);
    (next === 'list' ? listTab : mapTab).current?.focus();
  }

  return <>
    <Dialog className="artifact-dropdown" title={tr('gameHeader.artifactMap')} onClose={props.onClose}>
      <div className="artifact-toolbar">
        <div className="artifact-dropdown-head">
          <div className="artifact-location">
            <MapPinned size={20} aria-hidden="true" />
            <div>
              <span>{tr('artifactsPanel.currentSquare')}</span>
              <strong>{tr('artifactsPanel.worldSim', { world, sim })}</strong>
            </div>
          </div>
          <div className="artifact-capacity" role="status" aria-atomic="true">
            <span>{tr('artifactsPanel.activeArtifacts')}</span>
            <div>
              <span className="artifact-slots" aria-hidden="true">
                {Array.from({ length: MAX_ACTIVE_ARTIFACTS }, (_, i) =>
                  <span key={i} className={i < active.size ? 'is-filled' : ''} />)}
              </span>
              <strong>{tr('artifactsPanel.text', { length: active.size, MAX_ACTIVE_ARTIFACTS })}</strong>
            </div>
          </div>
        </div>
        <button type="button" className="artifact-close" onClick={props.onClose}
          title={tr('console.close')} aria-label={tr('console.close')}>
          <X size={18} aria-hidden="true" />
        </button>
        <div className="artifact-tabs" role="tablist" aria-label={tr('artifactsPanel.artifactViews')} onKeyDown={navigateTabs}>
          <button ref={listTab} type="button" role="tab" id={`${id}-list-tab`} aria-controls={`${id}-list`}
            aria-selected={view === 'list'} tabIndex={view === 'list' ? 0 : -1} onClick={() => setView('list')}>
            <Gem size={15} aria-hidden="true" />{tr('artifactsPanel.inventory', { count: available.length })}
          </button>
          <button ref={mapTab} type="button" role="tab" id={`${id}-map-tab`} aria-controls={`${id}-map`}
            aria-selected={view === 'map'} tabIndex={view === 'map' ? 0 : -1} onClick={() => setView('map')}>
            <Compass size={15} aria-hidden="true" />{tr('artifactsPanel.worldMap')}
          </button>
        </div>
      </div>

      <div className="artifact-view artifact-map-wrap" role="tabpanel" id={`${id}-map`}
        aria-labelledby={`${id}-map-tab`} hidden={view !== 'map'}>
        {view === 'map' && <ArtifactMap world={world} sim={sim} completedMapCells={props.completedMapCells}
          onPreview={setPreview} />}
      </div>

      <div className="artifact-view artifact-list-view" role="tabpanel" id={`${id}-list`}
        aria-labelledby={`${id}-list-tab`} hidden={view !== 'list'}>
        {searchable && <div className="artifact-search">
          <DialogSearch className="artifact-filter" label={tr('artifactsPanel.filterArtifacts')}
            placeholder={tr('artifactsPanel.filterByNameOrEffect')} value={filter} onChange={setFilter} />
          <button type="button" ref={activeFilter} className="btn artifact-active-filter"
            aria-pressed={activeOnly} onClick={() => setActiveOnly(value => !value)}>
            {activeOnly ? <Check size={14} aria-hidden="true" /> : <Filter size={14} aria-hidden="true" />}
            {tr('artifactsPanel.active')}
          </button>
        </div>}
        <div className="artifact-list">
          {filtered.length === 0 && <div className="empty-state" role="status">
            {tr(!available.length ? 'artifactsPanel.noArtifactsAvailable'
              : activeOnly && !active.size ? 'artifactsPanel.noneActive' : 'artifactsPanel.noMatchingArtifacts')}
          </div>}
          {filtered.map(item => {
            const isActive = active.has(item.id);
            const full = !isActive && active.size >= MAX_ACTIVE_ARTIFACTS;
            const label = `${id}-${item.id}`;
            const action = tr(full ? 'artifactsPanel.full' : isActive ? 'artifactsPanel.deactivateArtifact' : 'artifactsPanel.activateArtifact');
            return <div key={item.id} className={isActive ? 'artifact-item is-active' : 'artifact-item'}
              role="group" aria-labelledby={label}>
              <button type="button" className="artifact-inspect" aria-haspopup="dialog"
                aria-label={tr('artifactsPanel.inspect', { name: translate(item.name) })}
                aria-describedby={`${label}-effect`} onClick={() => setPreview(item)}>
                <span className="artifact-item-icon">
                  <ArtifactGlyph id={item.id} size={52} /><ZoomIn size={16} aria-hidden="true" />
                </span>
                <span>
                  <span className="artifact-name" id={label}>{translate(item.name)}</span>
                  <span className="artifact-effect" id={`${label}-effect`}>
                    {translate(item.effect)}
                    {!props.collectedArtifacts.includes(item.id) && <span>{tr('artifactsPanel.currentWorldOnly')}</span>}
                    {spent.has(item.id) && <span>{tr('artifactsPanel.spent')}</span>}
                  </span>
                </span>
              </button>
              <span id={`${label}-action`} hidden>{action}</span>
              <Btn disabled={full} variant={isActive ? 'success' : 'default'} title={action}
                aria-pressed={isActive} aria-describedby={`${label} ${label}-effect ${label}-action`}
                onClick={() => {
                  // Unequipping while filtered removes the button from the DOM.
                  if (activeOnly && isActive) activeFilter.current?.focus({ preventScroll: true });
                  game.act(isActive ? deactivateArtifact : activateArtifact, item.id);
                }}>
                {tr(isActive ? 'artifactsPanel.on' : 'artifactsPanel.use')}
              </Btn>
            </div>;
          })}
        </div>
      </div>
    </Dialog>
    {preview && <ArtifactPreview item={preview} inventory={props} spent={spent.has(preview.id)}
      onClose={() => setPreview(null)} />}
  </>;
});
