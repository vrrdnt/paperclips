import { localizedCompact as spellf, localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { Shield } from 'lucide-react';
import { SectionCard } from '../ui/SectionCard';
import { CombatCanvas } from './CombatCanvas';
import { ListeningPost } from '../ui/ListeningPost';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { visibleBattle, battleEndTimer } from '../../game/systems/combat';
import type { Ship } from '../../game/state';
import type { DisplaySnapshot } from '../../store/useGameStore';

interface Props { snap: DisplaySnapshot; }

function originalBattleScale(s: DisplaySnapshot): number {
  let scale = s.drifterCount >= s.probeCount ? s.probeCount / 100 : s.drifterCount / 100;
  if (scale < 1) scale = 1;
  return scale;
}

function ratioNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1000) return spellf(n);
  if (n >= 100) return localizedNumber(Math.round(n));
  return localizedNumber(n, n >= 10 ? 1 : 2);
}

function battleRatio(clips: number, drifters: number): string {
  if (clips <= 0 && drifters <= 0) return '0:0';
  if (clips <= 0) return '0:1';
  if (drifters <= 0) return '1:0';
  if (clips >= drifters) return `${ratioNumber(clips / drifters)}:1`;
  return `1:${ratioNumber(drifters / clips)}`;
}

function visibleShipCount(ships: readonly Ship[]): number {
  return ships.reduce((total, ship) => total + (ship.alive || ship.framesDead < 10 ? 1 : 0), 0);
}

function displayedCombatants(
  ships: readonly Ship[],
  remaining: number,
  initial: number,
  scale: number,
): number {
  const safeRemaining = Math.max(0, remaining);
  const visibleShips = visibleShipCount(ships);
  if (visibleShips === 0) return safeRemaining;

  const visualRemaining = visibleShips * Math.max(1, scale);
  const cap = initial > 0 ? initial : visualRemaining;
  return Math.max(safeRemaining, Math.min(cap, visualRemaining));
}

export function CombatPanel({ snap: s }: Props) {
  useLocale();
  const reduced = useReducedMotion();
  if (!s.battleFlag) return null;
  if (s.dismantle >= 1 && s.endTimer1 >= 190) return null;

  const active = visibleBattle(s);
  const showDisplay = !(s.dismantle >= 1 && s.endTimer1 >= 175);
  const visibleResult = active?.result && active.endDelay < battleEndTimer(s) ? active.result : null;
  const battleName = active?.name || s.battleName || tr('combat.drifterAttack');
  const battleScale = active?.scale || s.battleScale || originalBattleScale(s);
  const initialClips = active?.initialClipProbes ?? active?.clipProbes ?? 0;
  const initialDrifters = active?.initialDrifterProbes ?? active?.drifterProbes ?? 0;
  const displayProbes = active
    ? displayedCombatants(active.probeShips, active.clipProbes, initialClips, battleScale)
    : 0;
  const displayDrifters = active
    ? displayedCombatants(active.drifterShips, active.drifterProbes, initialDrifters, battleScale)
    : 0;
  const honorDelta = active?.honor ?? 0;
  const idle = s.drifterCount > 0 ? tr('combatPanel.awaitingDrifterAttack') : tr('combatPanel.noActiveBattle');

  return (
    <SectionCard title={tr('combatPanel.combat')} icon={<Shield size={14} />}>
      <div className="battle-heading" role="status" aria-atomic="true">
        <span>{active ? battleName : idle}</span>
        {visibleResult && (
          <span className={`battle-outcome ${visibleResult}`}>
            {visibleResult === 'victory' ? tr('combatPanel.victory2') : tr('combatPanel.defeat2')}
            {active?.honorApplied && <> · {tr('combatPanel.honor', {
              honorSign: honorDelta >= 0 ? '+' : '-', value2: spellf(Math.abs(honorDelta)),
            })}</>}
          </span>
        )}
      </div>
      {showDisplay && (active && !reduced ? <CombatCanvas /> : <ListeningPost />)}
      {active && (
        <dl className="battle-report-grid">
          <dt className="stat-label"><span className="ship-key probe" aria-hidden="true" />{tr('combatPanel.probes')}</dt>
          <dd className="stat-value">{spellf(displayProbes)}</dd>
          <dt className="stat-label"><span className="ship-key drifter" aria-hidden="true" />{tr('combatPanel.drifters')}</dt>
          <dd className="stat-value">{spellf(displayDrifters)}</dd>
          <dt className="stat-label">{tr('combatPanel.ratio')}</dt>
          <dd className="stat-value">{battleRatio(initialClips, initialDrifters)}</dd>
          <dt className="stat-label">{tr('combatPanel.scale')}</dt>
          <dd className="stat-value">{tr('combatPanel.1Dot', { battleScale: spellf(battleScale) })}</dd>
        </dl>
      )}
    </SectionCard>
  );
}
