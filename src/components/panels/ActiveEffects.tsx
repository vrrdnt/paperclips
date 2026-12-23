import { memo } from 'react';
import { A, ARTIFACTS, type ArtifactId } from '../../game/artifacts';
import { autonomousMinutes, needsCentralCoordination } from '../../game/autonomy';
import { PROJECT_BY_ID } from '../../game/projects';
import { MODELING, modelingSpeed } from '../../game/tournament';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { tr, translate } from '../../i18n';
import { useLocale } from '../../i18n/react';
import type { MessageKey } from '../../i18n/message';

type Effects = Pick<DisplaySnapshot, 'projectFlags' | 'activeArtifacts' | 'usedArtifactTriggers' |
  'usedRunArtifactTriggers' | 'humanFlag' | 'spaceFlag' | 'strategyEngineFlag' | 'autoTourneyStatus' |
  'milestoneFlag' | 'resetFlag' | 'dismantle' | 'qFlag' | 'swarmFlag' | 'compFlag' | 'investmentEngineFlag'>;

const descriptions: Partial<Record<number, MessageKey>> = {
  28: 'effects.market', 29: 'effects.market', 30: 'effects.market', 31: 'effects.market',
  34: 'effects.marketing', 37: 'effects.takeover', 38: 'effects.monopoly',
  102: 'effects.factory', 112: 'effects.drone', 118: 'effects.auto', 129: 'effects.hazard',
};

// Project flags survive stage transitions. Keep only ongoing modifiers,
// omitting instant rewards, unlocks, retired equipment and superseded tiers.
export function activeEffects(s: Effects) {
  const ids: number[] = [];
  const artifacts = new Set<ArtifactId>();
  const market = s.humanFlag && s.investmentEngineFlag;
  const strategy = s.strategyEngineFlag && s.dismantle < 4;
  if (s.humanFlag) {
    ids.push(1, 4, 5, 16, 23, 24, 25, 7, 8, 9, 10, 1001, 11, 12, 34, 37, 38);
    artifacts.add(A.WURTZITE_FANG).add(A.LONSDALEITE_CLAW).add(A.MARKOVS_BLANKET)
      .add(A.SATOSHIS_PYRAMID).add(A.UNSTABLE_WIRE_PORTAL).add(A.HEX_MEGA_LOYALTY);
  }
  if (market) {
    ids.push(28, 29, 30, 31);
    artifacts.add(A.MARTINGALES_DEMON).add(A.MUNGERS_REGRET).add(A.SHANNONS_VOLATILITY_PUMP).add(A.HUYGENS_DUTCH_BOOK);
  }
  if (!s.humanFlag && s.dismantle < 3) {
    ids.push(100, 101, 102, 110, 111, 112);
    artifacts.add(A.EXOTHERMIC_DECOMPOSITION).add(A.FROTH_RECOVERY).add(A.QUARK_GLUON_HEART);
    if (!s.spaceFlag) {
      ids.push(125);
      artifacts.add(A.MICROSTATE_LOOP_CALIBRATOR).add(A.OSCILLONS_ANTI_SUN).add(A.SMART_FACTORY_FORCE_FEEDBACK);
    }
  }
  if (s.spaceFlag && !s.dismantle) {
    ids.push(120, 129, 134);
    artifacts.add(A.ABANDONED_HYPERBOLIC_SOLITON).add(A.CADASTRAL_MAP).add(A.LABYRINTH_THREAD)
      .add(A.GRAPHENE_SHELL).add(A.BATTLE_BEACON).add(A.POLYPHASE_QUADRATURE_TRANSFORM);
    if (!s.projectFlags[132]) artifacts.add(A.SIERPINSKIS_COMPASS);
  }
  if (s.compFlag && s.dismantle < 6) {
    artifacts.add(A.KOLMOGOROVS_BOUNDARY).add(A.KOLMOGOROVS_INFINITESIMAL).add(A.BOLTZMANNS_BRAIN);
  }
  if (s.qFlag && s.dismantle < 5) artifacts.add(A.RECURSIVE_ARTHUR_MERLIN).add(A.EVERETTS_MIRROR);
  if (s.swarmFlag && s.dismantle < 2) artifacts.add(A.TRUE_LEXICON);
  const factor = modelingSpeed(s);
  if (strategy) {
    if (s.autoTourneyStatus) ids.push(118);
    ids.push(119, 128);
    if (factor > 1) ids.push(factor === 4 ? MODELING.parallel : MODELING.book);
    artifacts.add(A.ZERO_DETERMINANT_LATTICE);
  }
  const minutes = autonomousMinutes(s);
  if (minutes && !needsCentralCoordination(s)) ids.push(minutes === 15 ? 222 : minutes === 10 ? 221 : 220);

  const ongoing = ids.filter(id => s.projectFlags[id] === 1).flatMap(id => {
    const project = PROJECT_BY_ID.get(id);
    if (!project || typeof project.title === 'function') return [];
    const description = descriptions[id];
    const detail = id === MODELING.parallel || id === MODELING.book ? tr('effects.modeling', { factor })
      : id >= 220 && id <= 222 ? tr('effects.autonomy', { minutes })
      : description ? tr(description) : translate(project.description);
    return [{ id: String(id), title: translate(project.title).trim(), detail }];
  });
  const equipped = ARTIFACTS.filter(a => artifacts.has(a.id) && s.activeArtifacts.includes(a.id) &&
    !s.usedArtifactTriggers.includes(a.id) && !s.usedRunArtifactTriggers.includes(a.id));
  return [...ongoing, ...equipped.map(a => ({ id: a.id, title: translate(a.name), detail: translate(a.effect) }))];
}

export const ActiveEffects = memo(function ActiveEffects(props: Effects) {
  useLocale();
  const items = activeEffects(props);
  if (!items.length) return null;
  return <details className="active-effects">
    <summary>{tr('effects.label')} <span>{items.length}</span></summary>
    <dl>{items.map(item => <div key={item.id} data-effect={item.id}>
      <dt>{item.title}</dt><dd>{item.detail}</dd>
    </div>)}</dl>
  </details>;
});
