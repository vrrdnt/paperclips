import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronRight, Navigation, ZoomIn } from 'lucide-react';
import { artifactsAt, mapKey, MAP_SIZE, type ArtifactDef } from '../../game/artifacts';
import { warpToArtifactMapCell } from '../../game/actions';
import { game } from '../../game/runtime';
import { tr, translate } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { ArtifactGlyph } from '../ui/ArtifactGlyph';
import { Btn } from '../ui/Btn';
import { MapCompass } from '../ui/MapCompass';
import { buildGuide, nextMapIndex } from './artifactRoute';

interface Props {
  world: number;
  sim: number;
  completedMapCells: readonly string[];
  onPreview: (item: ArtifactDef) => void;
}

const rows = Array.from({ length: MAP_SIZE }, (_, y) =>
  Array.from({ length: MAP_SIZE }, (_, x) => ({
    world: x + 1, sim: y + 1, key: mapKey(x + 1, y + 1), index: y * MAP_SIZE + x,
    artifacts: artifactsAt(x + 1, y + 1),
  })));
const cells = rows.flat();
const labels = rows.map((_, i) => <span key={i}>{i + 1}</span>);

function CellSymbols({ artifacts }: { artifacts: readonly ArtifactDef[] }) {
  if (!artifacts.length) return <span className="map-cross" aria-hidden="true" />;
  return <span className="artifact-cell-icon">
    {artifacts.map(artifact => <ArtifactGlyph key={artifact.id} id={artifact.id} size={artifacts.length > 1 ? 20 : 30} />)}
  </span>;
}

interface CellProps {
  cell: typeof cells[number];
  stop?: number;
  selected: boolean;
  current: boolean;
  completed: boolean;
  select: (index: number) => void;
}

const MapCell = memo(function MapCell({ cell, stop, selected, current, completed, select }: CellProps) {
  useLocale();
  const title = [
    tr('artifacts.coordinates', { world: cell.world, simulation: cell.sim }),
    current ? tr('artifactsPanel.currentSquare') : '',
    stop ? tr('artifactsPanel.stop', { stop }) : '',
    tr(completed ? 'artifacts.complete' : 'artifacts.incomplete'),
    ...cell.artifacts.map(item => translate(item.name)),
  ].filter(Boolean).join(' · ');
  return <div role="gridcell" aria-selected={selected}>
    <button type="button" tabIndex={selected ? 0 : -1} title={title} aria-label={title}
      aria-current={current ? 'location' : undefined} data-index={cell.index} data-stop={stop}
      className={`artifact-map-cell${completed ? ' is-completed' : ''}${current ? ' is-current' : ''}`}
      onFocus={() => select(cell.index)} onClick={() => select(cell.index)}>
      <CellSymbols artifacts={cell.artifacts} />
      {stop && <span className="map-stop" aria-hidden="true">{stop}</span>}
      {completed && <Check className="map-check" size={13} strokeWidth={3} aria-hidden="true" />}
      {current && <span className="map-pin" aria-hidden="true" />}
    </button>
  </div>;
});

type Guide = NonNullable<ReturnType<typeof buildGuide>>;

function GuidePath({ guide }: { guide: Guide }) {
  return <svg className="artifact-path-guide" viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
    preserveAspectRatio="none" aria-hidden="true">
    <path d={guide.path} strokeDasharray=".065 .085" opacity=".5" />
    <path d={guide.highlight} />
    {guide.leg.slice(1).map((to, i) => {
      const from = guide.leg[i];
      const angle = Math.atan2(to.sim - from.sim, to.world - from.world) * 180 / Math.PI;
      const x = (from.world + to.world - 1) / 2, y = (from.sim + to.sim - 1) / 2;
      return <path key={to.key} d="M-.07-.09 .05 0-.07 .09" strokeWidth=".06"
        transform={`translate(${x} ${y}) rotate(${angle})`} />;
    })}
  </svg>;
}

function NextStop({ guide, select }: { guide: Guide; select: (index: number) => void }) {
  const { next, moves } = guide;
  return <button type="button" className="map-next"
    onClick={() => select((next.sim - 1) * MAP_SIZE + next.world - 1)}>
    <strong>{tr('artifactsPanel.nextStop', { world: next.world, sim: next.sim })}</strong>
    {moves.map(({ project, arrow, count }) => <span key={project}>
      {arrow} {tr(`projects.${project}.title`).trim()}{count > 1 && ` ×${count}`}
    </span>)}
    <ChevronRight size={16} aria-hidden="true" />
  </button>;
}

// Keep panning inside the map. Focusing a cell must not scroll the dialog
// (and its Close button) off the top of a short phone viewport.
function reveal(scroll: HTMLElement, center: boolean) {
  const button = scroll.querySelector<HTMLButtonElement>('button[tabindex="0"]');
  if (!button) return;
  const bounds = button.getBoundingClientRect();
  const box = scroll.getBoundingClientRect();
  const corner = scroll.querySelector<HTMLElement>('.map-corner')!;
  const dx = bounds.left - box.left - scroll.clientLeft - corner.offsetWidth;
  const dy = bounds.top - box.top - scroll.clientTop - corner.offsetHeight;
  const adjust = (offset: number, size: number, available: number) => center
    ? offset - (available - size) / 2
    : Math.floor(Math.min(0, offset)) + Math.ceil(Math.max(0, offset + size - available));
  scroll.scrollBy(adjust(dx, bounds.width, scroll.clientWidth - corner.offsetWidth),
    adjust(dy, bounds.height, scroll.clientHeight - corner.offsetHeight));
}

export function ArtifactMap({ world, sim, completedMapCells, onPreview }: Props) {
  useLocale();
  const origin = (sim - 1) * MAP_SIZE + world - 1;
  const [index, select] = useState(origin);
  const scroll = useRef<HTMLDivElement>(null);
  const findings = useRef<HTMLDivElement>(null);
  const directions = useId();
  const coordinates = useId();
  const completed = useMemo(() => new Set(completedMapCells), [completedMapCells]);
  const final = world === MAP_SIZE && sim === MAP_SIZE;
  const guide = useMemo(() => final ? null : buildGuide(world, sim, completed), [world, sim, completed, final]);
  const cell = cells[index];
  const current = index === origin;
  const canWarp = !current && completed.has(cell.key);

  useLayoutEffect(() => {
    const container = scroll.current!;
    const resize = new ResizeObserver(() => reveal(container, false));
    resize.observe(container);
    return () => resize.disconnect();
  }, []);

  useLayoutEffect(() => {
    reveal(scroll.current!, current);
    // On short screens the second discovery can extend below the fold.
    // Keep it reachable by keyboard and start each square at its first item.
    const notes = findings.current!;
    notes.scrollTop = 0;
    const resize = new ResizeObserver(() => {
      notes.tabIndex = notes.scrollHeight > notes.clientHeight ? 0 : -1;
    });
    resize.observe(notes);
    return () => resize.disconnect();
  }, [index, current]);

  function navigate(event: KeyboardEvent) {
    const next = nextMapIndex(index, event.key, event.ctrlKey || event.metaKey);
    if (next == null) return;
    event.preventDefault();
    scroll.current?.querySelector<HTMLButtonElement>(`[data-index="${next}"]`)?.focus({ preventScroll: true });
  }

  function centerOrigin() {
    if (current) reveal(scroll.current!, true);
    else select(origin);
  }

  function confirmWarp() {
    if (!canWarp || !window.confirm(tr('artifactsPanel.warpToWorldSimulationCurrentRunProgressWill', {
      cellWorld: cell.world, cellSim: cell.sim,
    }))) return;
    // A successful warp installs the new run and closes this dialog.
    game.act(warpToArtifactMapCell, cell.world, cell.sim);
  }

  return <div className="artifact-chart">
    <div className="artifact-map-scroll" ref={scroll} tabIndex={-1}>
      <div className="artifact-map-paper">
        <span className="map-corner" aria-hidden="true">+</span>
        <div className="map-axis map-columns" aria-hidden="true">{labels}</div>
        <div className="map-axis map-rows" aria-hidden="true">{labels}</div>
        <div className="artifact-map-grid-wrap">
          <div className="artifact-map-grid" role="grid" aria-label={tr('artifactsPanel.worldMap')}
            aria-describedby={directions} onKeyDown={navigate}>
            {rows.map(row => <div role="row" key={row[0].sim}>
              {row.map(point => <MapCell key={point.key} cell={point} selected={point.index === index}
                current={point.index === origin} completed={completed.has(point.key)}
                stop={guide?.stops.get(point.key)} select={select} />)}
            </div>)}
          </div>
          {guide && <GuidePath guide={guide} />}
        </div>
      </div>
    </div>
    <div className="artifact-details">
      <div className="map-reading">
        <button type="button" className="map-center" title={tr('artifactsPanel.centerCurrent')}
          aria-label={tr('artifactsPanel.centerCurrent')} onClick={centerOrigin}>
          <MapCompass dx={cell.world - world} dy={cell.sim - sim} />
        </button>
        <div className="map-coordinates" id={coordinates}>
          <strong>{tr('artifactsPanel.worldSim', { world: cell.world, sim: cell.sim })}</strong>
          <span>{tr(current ? 'artifactsPanel.currentSquare' : canWarp ? 'artifactsPanel.completed' : 'artifactsPanel.unfinished')}</span>
        </div>
        {canWarp && <Btn className="map-warp" aria-describedby={coordinates} onClick={confirmWarp}>
          <Navigation size={15} aria-hidden="true" />{tr('artifactsPanel.warp')}
        </Btn>}
      </div>
      <div className="map-findings" ref={findings} role="region" aria-live="polite" aria-labelledby={coordinates}>
        {cell.artifacts.length === 0
          ? <div className="map-empty">{tr('artifactsPanel.emptySquare')}</div>
          : cell.artifacts.map(item => <button type="button" className="map-discovery" key={item.id}
              aria-haspopup="dialog" aria-label={tr('artifactsPanel.inspect', { name: translate(item.name) })}
              onClick={() => onPreview(item)}>
              <span className="artifact-item-icon">
                <ArtifactGlyph id={item.id} size={36} /><ZoomIn size={14} aria-hidden="true" />
              </span>
              <span><strong>{translate(item.name)}</strong>{translate(item.effect)}</span>
            </button>)}
      </div>
      {guide && <NextStop guide={guide} select={select} />}
      {final && <div className="map-final">{tr('artifactsPanel.final')}</div>}
      <div className="map-key">
        <span><span className="map-pin" aria-hidden="true" />{tr('artifactsPanel.here')}</span>
        <span><Check size={14} aria-hidden="true" />{tr('artifactsPanel.completedCount', { count: completed.size, total: cells.length })}</span>
        {guide && <span><span className="map-route" aria-hidden="true" />{tr('artifactsPanel.guide')}</span>}
      </div>
      <div className="map-directions" id={directions}>{tr('artifactsPanel.directions')}</div>
    </div>
  </div>;
}
