import { message } from '../../i18n/message';
import type { GameState, SwarmStatus } from '../state';
import { A, activeArtifactMultiplier } from '../artifacts';
import { displayMessage } from '../messages';

type Conditions = Pick<GameState, 'harvesterLevel' | 'wireDroneLevel' | 'powMod' | 'spaceFlag' |
  'projectFlags' | 'swarmFlag' | 'boredomFlag' | 'disorgFlag'>;
type Focus = Pick<GameState, 'sliderPos' | 'activeArtifacts'>;
type GiftState = Conditions & Focus & Pick<GameState, 'giftBits' | 'giftCountdown' | 'giftPeriod'>;

export const clampSwarmFocus = (value: number) => Math.max(0, Math.min(200, value));

function population(s: Conditions): number {
  return Math.floor(s.harvesterLevel + s.wireDroneLevel);
}

// The last override in the original update order wins. Read the flags directly
// so a recovery command takes effect before the next 10 ms simulation step.
export function swarmStatus(s: Conditions, size = population(s)): SwarmStatus {
  if (s.disorgFlag === 1) return 5;
  if (s.boredomFlag === 1) return 3;
  if (!s.swarmFlag) return 6;
  if (size === 0) return 7;
  if (size === 1) return 8;
  if (s.spaceFlag === 1 && !s.projectFlags[130]) return 9;
  return s.powMod === 0 ? 6 : 0;
}

function giftSize(size: number, position: number): number {
  return Math.max(1, Math.round(Math.log10(Math.max(1, size)) * position / 100));
}

function bitRate(s: Focus, size: number): number {
  return Math.log(size) * (s.sliderPos / 100) * activeArtifactMultiplier(s, A.TRUE_LEXICON);
}

/** Estimate at the current focus and population. A completed gift is paid
 * at the start of the next tick, even if generation has just stopped. */
export function swarmForecast(s: GiftState) {
  const size = population(s);
  const status = swarmStatus(s, size);
  const rate = status === 0 && size > 1 ? bitRate(s, size) : 0;
  const ready = s.giftCountdown <= 0;
  const ticks = ready ? 1 : rate > 0 ? Math.max(1, Math.ceil((s.giftPeriod - s.giftBits) / rate)) + 1 : null;
  const percent = ready ? 100 : s.giftPeriod > 0 ? Math.max(0, Math.min(99, Math.floor(s.giftBits / s.giftPeriod * 100))) : 0;
  return { size, status, ticks, percent, amount: giftSize(size, s.sliderPos) };
}

// ── Swarm — updateSwarm() ─────────────────────────────────────────────────
export function tickSwarm(s: GameState): void {
  if (!isFinite(s.swarmGifts) || s.swarmGifts < 0) s.swarmGifts = 0;
  const d = population(s);

  // Boredom: triggered by no harvestable matter with drones idle
  if (s.availableMatter === 0 && d >= 1) {
    s.boredomLevel++;
  } else if (s.availableMatter > 0 && s.boredomLevel > 0) {
    s.boredomLevel--;
  }
  if (s.boredomLevel >= 30000) {
    s.boredomFlag = 1;
    s.boredomLevel = 0;
    if (s.boredomMsg === 0) {
      displayMessage(s, message("log.noMatterToHarvestInactivityHasCausedThe"));
      s.boredomMsg = 1;
    }
  }

  // Disorganization: drone imbalance
  const droneRatio = Math.max(s.harvesterLevel + 1, s.wireDroneLevel + 1)
                   / Math.min(s.harvesterLevel + 1, s.wireDroneLevel + 1);
  if (droneRatio < 1.5 && s.disorgCounter > 1) {
    s.disorgCounter -= 0.01;
  } else if (droneRatio > 1.5) {
    let x = droneRatio / 10000;
    if (x > 0.01) x = 0.01;
    s.disorgCounter += x;
  }
  if (s.disorgCounter >= 100) {
    s.disorgFlag = 1;
    if (s.disorgMsg === 0) {
      displayMessage(s, message("log.imbalanceBetweenHarvesterAndWireDroneLevelsHas"));
      s.disorgMsg = 1;
    }
  }

  s.swarmStatus = swarmStatus(s, d);

  if (s.giftCountdown <= 0) {
    s.nextGift = giftSize(d, s.sliderPos);
    s.swarmGifts += s.nextGift;
    if (s.milestoneFlag < 15) {
      displayMessage(s, message("log.theSwarmHasGeneratedAGiftOfAdditional", { nextGift: s.nextGift }));
    }
    s.giftBits = 0;
    s.giftCountdown = s.giftPeriod;
  }

  // Gift generation (active swarm only)
  if (s.swarmStatus === 0 && d > 1) {
    s.giftBitGenerationRate = bitRate(s, d);
    if (s.giftBitGenerationRate > 0) {
      s.giftBits += s.giftBitGenerationRate;
      s.giftCountdown = (s.giftPeriod - s.giftBits) / s.giftBitGenerationRate;
    }
  }
}
