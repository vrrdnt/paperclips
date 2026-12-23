import { useGraphics } from '../../browser/display';
import { cruiseSpeed } from '../fleet/cruise';
import { OrbitChart } from '../ui/OrbitChart';
import { WireMill } from '../ui/WireMill';
import type { ProductionForecast } from '../../game/systems/space';
import { tr, localizedExploration, localizedCompact as spellf, localizedNumber as formatWithCommas } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { Globe, Rocket, Cable } from 'lucide-react';
import { SectionCard } from '../ui/SectionCard';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { makeProbe } from '../../game/actions';
import { EquipmentControls } from './EquipmentControls';
import { PROBE_BASE_COST, canLaunchProbe, probeLevel } from '../../game/probes';

interface Props { snap: DisplaySnapshot; }

export function WireProductionPanel({ snap: s, line }: Props & { line: ProductionForecast | null }) {
  useLocale();
  const hideSpaceExploration = s.dismantle >= 1 && s.endTimer1 >= 150;
  const hideWireProduction = s.dismantle >= 2;
  const showUniverse  = s.spaceFlag === 1 && !hideSpaceExploration;
  const showRecoveredWire = s.spaceFlag === 1 && hideWireProduction;
  const showHarvesters = s.harvesterFlag === 1;
  const showWireDrones = s.wireDroneFlag === 1;
  const showMill = showHarvesters && showWireDrones && s.wireProductionFlag === 1 && s.factoryFlag === 1;
  if (!line && !showRecoveredWire) return null;
  const effectiveSpeed = probeLevel(s, 'probeSpeed');
  const effectiveExploration = probeLevel(s, 'probeNav');
  const explorationIdle = showUniverse && s.probeCount >= 1 && (effectiveSpeed <= 0 || effectiveExploration <= 0);
  const drones = s.harvesterLevel >= 1 || s.wireDroneLevel >= 1;
  const noMatter = line && showUniverse && line.available <= 0 && s.acquiredMatter <= 0;
  const note = !line || !drones ? null
    : noMatter ? tr(explorationIdle ? 'spacePanel.matterIdleAssignProbeTrustToSpeedAnd' : 'spacePanel.matterIdleNoExploredMatterAvailable')
    : !showUniverse && line.power <= 0 ? tr('wireMill.power')
    : s.swarmFlag && s.sliderPos === 200 ? tr('wireMill.thinking') : null;

  return (
    <>
      {/* Wire Production: matter + wire resources, then drone counts/controls */}
      {line && (
        <SectionCard titleKey="spacePanel.wireProduction" icon={<Cable size={14} />}>
          {(showMill || drones) && <WireMill snap={s} line={line} complete={showMill} />}
          {showHarvesters && (
            <>
              <div className="stat-row">
                <span className="stat-label">{tr("spacePanel.matterAvailable")}</span>
                <span className="stat-value">{spellf(s.availableMatter)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">{tr("spacePanel.matterUnused")}</span>
                <span className="stat-value">{spellf(s.acquiredMatter)}</span>
              </div>
              {!showMill && <div className="stat-row">
                <span className="stat-label">{tr("spacePanel.matterSec")}</span>
                <span className="stat-value">{spellf(line.harvest)}</span>
              </div>}
            </>
          )}
          {showWireDrones && (
            <>
              <div className="stat-row">
                <span className="stat-label">{tr("businessPanel.wire")}</span>
                <span className="stat-value">{spellf(s.wire)}</span>
              </div>
              {!showMill && s.wireProductionFlag === 1 && (
                <div className="stat-row">
                  <span className="stat-label">{tr("spacePanel.wireSec")}</span>
                  <span className="stat-value">{spellf(line.winding)}</span>
                </div>
              )}
            </>
          )}
          {note && <div className="idle-note">{note}</div>}

          <hr className="divider" />

          {/* Harvester Drones — build manually only before going to space */}
          {showHarvesters && (
            <>
              <div className="stat-row">
                <span className="stat-label">{showUniverse ? tr("spacePanel.harvesterProbes") : tr("spacePanel.harvesterDrones")}</span>
                <span className="stat-value">{showUniverse ? spellf(s.harvesterLevel) : formatWithCommas(s.harvesterLevel)}</span>
              </div>
              {!showUniverse && <EquipmentControls kind="harvester" snap={s} />}
            </>
          )}

          {/* Wire Drones */}
          {showWireDrones && (
            <>
              <div className="stat-row" style={{ marginTop: showHarvesters ? 6 : 0 }}>
                <span className="stat-label">{showUniverse ? tr("spacePanel.wireProbes") : tr("spacePanel.wireDrones")}</span>
                <span className="stat-value">{showUniverse ? spellf(s.wireDroneLevel) : formatWithCommas(s.wireDroneLevel)}</span>
              </div>
              {!showUniverse && <EquipmentControls kind="wireDrone" snap={s} />}
            </>
          )}
        </SectionCard>
      )}

      {showRecoveredWire && (
        <SectionCard titleKey="businessPanel.wire" icon={<Cable size={14} />}>
          <div className="stat-row">
            <span className="stat-label">{tr("spacePanel.recoveredWire")}</span>
            <span className="stat-value">{formatWithCommas(s.wire)}</span>
          </div>
        </SectionCard>
      )}

    </>
  );
}

export function SpaceExplorationPanel({ snap: s }: Props) {
  useLocale();
  const graphics = useGraphics();
  if (!s.spaceFlag || (s.dismantle >= 1 && s.endTimer1 >= 150)) return null;
  const universeProgress = Number.isFinite(s.colonized)
    ? Math.max(0, Math.min(100, s.colonized))
    : 0;
  const effectiveSpeed = probeLevel(s, 'probeSpeed');
  const effectiveExploration = probeLevel(s, 'probeNav');
  const explorationIdle = s.probeCount >= 1 && (effectiveSpeed <= 0 || effectiveExploration <= 0);
  const reading = localizedExploration(universeProgress);
  const speed = cruiseSpeed(s.probeCount, effectiveSpeed, effectiveExploration, universeProgress);
  const velocity = formatWithCommas(speed, !speed || speed >= 100 ? 0 : speed >= 1 ? 2 : 4);
  return (
    <SectionCard titleKey="spacePanel.spaceExploration" icon={<Globe size={14} />}>
      <div className="stat-row">
        <span className="stat-label">{tr("spacePanel.universeExplored")}</span>
        <span className="stat-value" data-small-survey={universeProgress > 0 && universeProgress < .0001 ? true : undefined}>
          {reading}
        </span>
      </div>
      <div
        className="universe-progress" data-complete={universeProgress === 100 || undefined}
        role="progressbar"
        aria-label={tr("spacePanel.universeExplored")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={universeProgress}
        aria-valuetext={reading}
      >
        {graphics && <OrbitChart percent={universeProgress} speed={speed} snap={s} />}
        <div className="universe-progress-track">
          <div className="universe-progress-fill" style={{ width: `${universeProgress}%` }} />
        </div>
      </div>
      <div className="stat-row cruise-speed" title={tr('spacePanel.speedHint')}>
        <span className="stat-label">{tr('spacePanel.speed')}</span>
        <span className="stat-value" role="group" aria-label={tr('spacePanel.lightSpeed', { velocity })}>
          {velocity} <i aria-hidden="true">c</i>
        </span>
      </div>
      {explorationIdle && (
        <div className="idle-note">{tr("spacePanel.explorationIdleSpeedAndExplorationAreRequired")}</div>
      )}

      <ActionGroup style={{ marginTop: 8 }} aria-label={tr('spacePanel.launched')} aria-description={spellf(s.probesLaunched)}>
        <Btn variant="primary" full holdRepeat
          onClick={() => { game.act(makeProbe); }}
          disabled={!canLaunchProbe(s)}>
          <Rocket size={13} /><span className="launch-label">{tr("spacePanel.launchProbe", { cost: spellf(PROBE_BASE_COST) })}</span>
        </Btn>
      </ActionGroup>

      <hr className="divider" />

      <div className="stat-row">
        <span className="stat-label">{tr("spacePanel.launched")}</span>
        <span className="stat-value">{spellf(s.probesLaunched)}</span>
      </div>
      <div className="stat-row">
        <span className="stat-label">{tr("spacePanel.descendents")}</span>
        <span className="stat-value">{spellf(s.probesBorn)}</span>
      </div>
      {s.probesLostHazards >= 1 && (
        <div className="stat-row">
          <span className="stat-label">{tr("spacePanel.lostToHazards")}</span>
          <span className="stat-value">{spellf(s.probesLostHazards)}</span>
        </div>
      )}
      {s.probesLostDrift >= 1 && (
        <div className="stat-row">
          <span className="stat-label">{tr("spacePanel.lostToValueDrift")}</span>
          <span className="stat-value">{spellf(s.probesLostDrift)}</span>
        </div>
      )}
      {s.probesLostCombat >= 1 && (
        <div className="stat-row">
          <span className="stat-label">{tr("spacePanel.lostToCombat")}</span>
          <span className="stat-value">{spellf(s.probesLostCombat)}</span>
        </div>
      )}
      <div className="stat-row">
        <span className="stat-label">{tr("spacePanel.total")}</span>
        <span className="stat-value">{spellf(s.probeCount)}</span>
      </div>

      {s.drifterCount >= 1 && (
        <div className="stat-row">
          <span className="stat-label">{tr("combatPanel.drifters")}</span>
          <span className="stat-value">{spellf(s.drifterCount)}</span>
        </div>
      )}
      {s.driftersKilled >= 1 && (
        <div className="stat-row">
          <span className="stat-label">{tr("spacePanel.driftersKilled")}</span>
          <span className="stat-value">{spellf(s.driftersKilled)}</span>
        </div>
      )}
    </SectionCard>
  );
}
