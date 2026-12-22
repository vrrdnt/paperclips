import { tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { Shield } from 'lucide-react';
import { SectionCard } from '../ui/SectionCard';
import { CombatCanvas } from './CombatCanvas';
import { DisplaySnapshot } from '../../store/useGameStore';
import { localizedCompact as spellf } from '../../i18n';

interface Props { snap: DisplaySnapshot; }

function originalBattleScale(s: DisplaySnapshot): number {
  let scale = s.drifterCount >= s.probeCount ? s.probeCount / 100 : s.drifterCount / 100;
  if (scale < 1) scale = 1;
  return scale;
}

function ratioNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1000) return spellf(n);
  if (n >= 100) return Math.round(n).toLocaleString();
  if (n >= 10) return n.toFixed(1);
  return n.toFixed(2);
}

function battleRatio(clips: number, drifters: number): string {
  if (clips <= 0 && drifters <= 0) return '0:0';
  if (clips <= 0) return '0:1';
  if (drifters <= 0) return '1:0';
  if (clips >= drifters) return `${ratioNumber(clips / drifters)}:1`;
  return `1:${ratioNumber(drifters / clips)}`;
}

function visibleBattle(s: DisplaySnapshot) {
  for (let i = s.battles.length - 1; i >= 0; i--) {
    if (!s.battles[i].over) return s.battles[i];
  }
  return s.battles[s.battles.length - 1];
}

function battleEndTimer(s: DisplaySnapshot): number {
  return s.projectFlags[121] === 1 ? 200 : 100;
}

type VisibleBattle = NonNullable<ReturnType<typeof visibleBattle>>;
type BattleShips = VisibleBattle['probeShips'];

function visibleShipCount(ships: BattleShips): number {
  return ships.reduce((total, ship) => total + (ship.alive || ship.framesDead < 10 ? 1 : 0), 0);
}

function displayedCombatants(
  ships: BattleShips,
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
  if (!s.battleFlag) return null;
  if (s.dismantle >= 1 && s.endTimer1 >= 190) return null;

  const active = visibleBattle(s);
  const showCanvas = !(s.dismantle >= 1 && s.endTimer1 >= 175);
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
  const honorSign = honorDelta >= 0 ? '+' : '-';

  return (
    <SectionCard title={tr("combatPanel.combat")} icon={<Shield size={14} />}>
      <div className="battle-heading">
        <span>{active ? battleName : tr("combatPanel.awaitingDrifterAttack")}</span>
        {visibleResult && (
          <span className={`battle-outcome-pill ${visibleResult}`}>
            {visibleResult === 'victory' ? tr("combatPanel.victory") : tr("combatPanel.defeat")}
          </span>
        )}
      </div>
      {showCanvas && <CombatCanvas active={!!active} />}
      {visibleResult && (
        <div className={`battle-outcome-row ${visibleResult}`}>
          <span>{visibleResult === 'victory' ? tr("combatPanel.victory2") : tr("combatPanel.defeat2")}</span>
          <span>{tr("combatPanel.honor", { honorSign: honorSign, value2: spellf(Math.abs(honorDelta)) })}</span>
        </div>
      )}
      {active ? (
        <div className="battle-report-grid">
          <span className="stat-label">{tr("combatPanel.probes")}</span>
          <span className="stat-value">{spellf(displayProbes)}</span>
          <span className="stat-label">{tr("combatPanel.drifters")}</span>
          <span className="stat-value">{spellf(displayDrifters)}</span>
          <span className="stat-label">{tr("combatPanel.ratio")}</span>
          <span className="stat-value">{battleRatio(initialClips, initialDrifters)}</span>
          <span className="stat-label">{tr("combatPanel.scale")}</span>
          <span className="stat-value">{tr("combatPanel.1Dot", { battleScale: spellf(battleScale) })}</span>
        </div>
      ) : (
        <div className="battle-idle">{tr("combatPanel.noActiveBattle")}</div>
      )}
    </SectionCard>
  );
}
