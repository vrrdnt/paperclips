import { numberValue, message } from '../i18n/message';
// Player commands mutate only the supplied GameState. No browser or storage I/O.
import { GameState } from './state';
import { displayMessage } from './messages';
import { buyWire as autoBuyWire, marketingAtLevel, MIN_CLIP_PRICE } from './systems/business';
import { transferQuote } from './systems/investments';
import { clampSwarmFocus, swarmStatus } from './systems/swarm';
import {
  CLIPPER_PAYOUT_CHANCE, clipperPayout, clipperPrice, EXTRA_MEGA_CLIPPERS, MEGA_BONUS_CHANCE,
  megaClipperPrice, produceClips,
} from './production';
import { nextEquipmentPrice } from './equipment';
import { PROBE_BASE_COST, canLaunchProbe, probeTrustCost, probeUsed, type ProbeAttr } from './probes';
import { creativitySpeedForProcessors, quantumPulse } from './systems/computing';
import { random } from './random';
import {
  A,
  ARTIFACT_BY_ID,
  ArtifactId,
  activateMapArtifact,
  artifactTriggerUnused,
  deactivateMapArtifact,
  hasActiveArtifact,
  markArtifactTriggerUsed,
  warpToCompletedCell,
} from './artifacts';
export { probeUsed } from './probes';
export { runTourney } from './tournament';

export { MIN_CLIP_PRICE };
export const PRICE_SLIDER_MAX = 3.00;

// ── Clips ─────────────────────────────────────────────────────────────────
export function clipClick(s: GameState, n = 1): void {
  const produced = produceClips(s, n);
  if (s.dismantle >= 4) s.finalClips += produced;
}

// ── Wire ──────────────────────────────────────────────────────────────────
export function buyWire(s: GameState): void {
  autoBuyWire(s);
}

export function toggleWireBuyer(s: GameState): void {
  s.wireBuyerStatus = s.wireBuyerStatus === 1 ? 0 : 1;
}

// ── Clippers ──────────────────────────────────────────────────────────────
export function makeClipper(s: GameState): void {
  if (s.funds < s.clipperCost) return;
  s.funds -= s.clipperCost;
  s.clipmakerLevel++;
  s.clipmakerLevel2++;
  s.clipperCost = clipperPrice(s.clipmakerLevel);
  if (hasActiveArtifact(s, A.SATOSHIS_PYRAMID) && random(s) < CLIPPER_PAYOUT_CHANCE) {
    const payout = clipperPayout(s.clipmakerLevel);
    s.funds += payout;
    displayMessage(s, message("log.satoshiSPyramidGenerated", { payout: numberValue(payout, 0) }));
  }
}

export function makeMegaClipper(s: GameState): void {
  if (s.funds < s.megaClipperCost) return;
  s.funds -= s.megaClipperCost;
  s.megaClipperLevel++;
  if (hasActiveArtifact(s, A.HEX_MEGA_LOYALTY) && random(s) < MEGA_BONUS_CHANCE) {
    s.megaClipperLevel += EXTRA_MEGA_CLIPPERS;
    displayMessage(s, message("log.hexDimensionalMegaclipperLoyaltyChipAdded6Megaclippers"));
  }
  s.megaClipperCost = megaClipperPrice(s.megaClipperLevel);
}

// ── Marketing ─────────────────────────────────────────────────────────────
export function lowerPrice(s: GameState): void {
  if (s.margin <= MIN_CLIP_PRICE) return;
  setPrice(s, s.margin - 0.01);
}

export function raisePrice(s: GameState): void {
  setPrice(s, s.margin + 0.01);
}

export function setPrice(s: GameState, price: number): void {
  const cents = Math.round(price * 100);
  if (!Number.isFinite(cents)) return;
  s.margin = Math.max(MIN_CLIP_PRICE, cents / 100);
}

export function buyAds(s: GameState): void {
  const cost = effectiveAdCost(s);
  if (s.funds < cost) return;
  s.funds -= cost;
  s.marketingLvl++;
  s.marketing = marketingAtLevel(s.marketingLvl);
  s.adCost = Math.floor(s.adCost * 2);
  displayMessage(s, message("log.marketingLevelIncreasedTo", { marketingLvl: s.marketingLvl }));
}

export function effectiveAdCost(s: Pick<GameState, 'adCost' | 'activeArtifacts'>): number {
  return hasActiveArtifact(s, A.MARKOVS_BLANKET) ? s.adCost / 2 : s.adCost;
}

// ── Processors / Memory ───────────────────────────────────────────────────
export function addProc(s: GameState): void {
  const hasTrustCapacity = s.trust > s.processors + s.memory;
  const hasSwarmGift = s.swarmGifts > 0;
  if (!hasTrustCapacity && !hasSwarmGift) return;
  if (hasSwarmGift && !s.humanFlag) s.swarmGifts--;
  s.processors++;
  s.creativitySpeed = creativitySpeedForProcessors(s.processors);
  displayMessage(
    s,
    s.creativityOn ? message("log.processorAddedOperationsOrCreativityPerSecIncreased") : message("log.processorAddedOperationsPerSecIncreased"),
  );
}

export function addProcAmount(s: GameState, rawAmount: number): void {
  const amount = claimComputeAllocation(s, rawAmount);
  if (amount <= 0) return;
  s.processors += amount;
  s.creativitySpeed = creativitySpeedForProcessors(s.processors);
  displayMessage(
    s,
    s.creativityOn ? message("log.processorsAddedOperationsOrCreativityPerSecIncreased", { amount: numberValue(amount) }) : message("log.processorsAddedOperationsPerSecIncreased", { amount: numberValue(amount) }),
  );
}

export function addMem(s: GameState): void {
  const hasTrustCapacity = s.trust > s.processors + s.memory;
  const hasSwarmGift = s.swarmGifts > 0;
  if (!hasTrustCapacity && !hasSwarmGift) return;
  if (hasSwarmGift && !s.humanFlag) s.swarmGifts--;
  s.memory++;
  displayMessage(s, message("log.memoryAddedMaxOperationsIncreased"));
}

export function addMemAmount(s: GameState, rawAmount: number): void {
  const amount = claimComputeAllocation(s, rawAmount);
  if (amount <= 0) return;
  s.memory += amount;
  displayMessage(s, message("log.memoryAddedMaxOperationsIncreased2", { amount: numberValue(amount) }));
}

function claimComputeAllocation(s: GameState, rawAmount: number): number {
  const requested = Math.floor(rawAmount);
  if (!Number.isFinite(requested) || requested <= 0) return 0;

  const available = s.humanFlag === 1
    ? Math.max(0, s.trust - (s.processors + s.memory))
    : Math.max(0, Math.floor(s.swarmGifts));
  const amount = Math.min(requested, available);
  if (amount <= 0) return 0;

  if (s.humanFlag === 0) s.swarmGifts = Math.max(0, s.swarmGifts - amount);
  return amount;
}

// ── Quantum compute ───────────────────────────────────────────────────────
export function qComp(s: GameState): void {
  s.qFade = 1;
  if (s.nextQchip === 0) {
    displayMessage(s, message("log.needPhotonicChips"));
    return;
  }
  const pulse = quantumPulse(s);
  s.standardOps = pulse.standardOps;
  s.tempOps = pulse.tempOps;
  s.operations = pulse.operations;
  if (pulse.limited) {
    s.opFade = 0.01;
    s.opFadeTimer = 0;
  }
}

// ── Investments ───────────────────────────────────────────────────────────
export function investDeposit(s: GameState): void {
  const { principal, credit, bonus } = transferQuote(s, 'deposit');
  // A zero-dollar transfer must not consume the first deposit bonus.
  if (principal <= 0) return;
  if (bonus) {
    s.usedRunArtifactTriggers.push(bonus);
    displayMessage(s, message("log.martingaleSDemonDoubledYourFirstDeposit"));
  }
  s.ledger -= principal;
  s.bankroll += credit;
  s.funds = 0;
}

export function investWithdraw(s: GameState): void {
  const { principal, credit, bonus } = transferQuote(s, 'withdraw');
  if (principal <= 0) return;
  if (bonus) {
    s.usedRunArtifactTriggers.push(bonus);
    displayMessage(s, message("log.mungerSRegretDoubledYourFirstWithdrawal"));
  }
  s.ledger += credit;
  s.funds += credit;
  s.bankroll = 0;
}

export function investUpgrade(s: GameState): void {
  if (s.yomi < s.investUpgradeCost) return;
  s.yomi -= s.investUpgradeCost;
  s.investLevel++;
  s.stockGainThreshold += 0.01;
  s.investUpgradeCost = Math.floor(Math.pow(s.investLevel + 1, Math.E) * 100);
  displayMessage(s, message("log.investmentEngineUpgradedExpectedProfitLossRatioNow", { stockGainThreshold: s.stockGainThreshold }));
}

// ── Strategy / Tournament ─────────────────────────────────────────────────
export function toggleAutoTourney(s: GameState): void {
  s.autoTourneyStatus = s.autoTourneyStatus === 1 ? 0 : 1;
}

// ── Space phase ───────────────────────────────────────────────────────────
export function makeProbe(s: GameState): void {
  if (!canLaunchProbe(s)) return;
  s.unusedClips -= PROBE_BASE_COST;
  s.probeCount++;
  s.probesLaunched++;
}

export function makeFactory(s: GameState): void {
  if (s.unusedClips < s.factoryCost) return;
  s.unusedClips -= s.factoryCost;
  s.factoryBill += s.factoryCost;
  s.factoryLevel++;
  const lvl = s.factoryLevel;
  let fcmod = 1;
  if      (lvl > 0   && lvl < 8)   fcmod = 11 - lvl;
  else if (lvl > 7   && lvl < 13)  fcmod = 2;
  else if (lvl > 12  && lvl < 20)  fcmod = 1.5;
  else if (lvl > 19  && lvl < 39)  fcmod = 1.25;
  else if (lvl > 38  && lvl < 79)  fcmod = 1.15;
  else if (lvl > 78)               fcmod = 1.10;
  s.factoryCost = s.factoryCost * fcmod;
}

export function makeHarvester(s: GameState, qty = 1): void {
  for (let i = 0; i < qty; i++) {
    if (s.unusedClips < s.harvesterCost) break;
    s.unusedClips -= s.harvesterCost;
    s.harvesterBill += s.harvesterCost;
    s.harvesterLevel++;
    s.harvesterCost = nextEquipmentPrice.harvester(s.harvesterLevel);
  }
}

export function makeWireDrone(s: GameState, qty = 1): void {
  for (let i = 0; i < qty; i++) {
    if (s.unusedClips < s.wireDroneCost) break;
    s.unusedClips -= s.wireDroneCost;
    s.wireDroneBill += s.wireDroneCost;
    s.wireDroneLevel++;
    s.wireDroneCost = nextEquipmentPrice.wireDrone(s.wireDroneLevel);
  }
}

export function makeFarm(s: GameState, qty = 1): void {
  for (let i = 0; i < qty; i++) {
    if (s.unusedClips < s.farmCost) break;
    s.unusedClips -= s.farmCost;
    s.farmBill += s.farmCost;
    s.farmLevel++;
    s.farmCost = nextEquipmentPrice.farm(s.farmLevel);
  }
}

export function makeBattery(s: GameState, qty = 1): void {
  for (let i = 0; i < qty; i++) {
    if (s.unusedClips < s.batteryCost) break;
    s.unusedClips -= s.batteryCost;
    s.batteryBill += s.batteryCost;
    s.batteryLevel++;
    s.batteryCost = nextEquipmentPrice.battery(s.batteryLevel);
  }
}

// ── Probe design ──────────────────────────────────────────────────────────
export function raiseProbeAttr(s: GameState, attr: ProbeAttr): void {
  if (attr === 'probeCombat' && s.projectFlags[131] !== 1) return;
  const used = probeUsed(s);
  if (s.probeTrust - used < 1) return;
  s[attr]++;
}

export function lowerProbeAttr(s: GameState, attr: ProbeAttr): void {
  if (s[attr] < 1) return;
  s[attr]--;
}

export function increaseProbeTrust(s: GameState): void {
  const cost = probeTrustCost(s.probeTrust);
  if (s.yomi < cost || s.probeTrust >= s.maxTrust) return;
  s.yomi -= cost;
  s.probeTrust++;
}

export function increaseMaxTrust(s: GameState): void {
  if (s.projectFlags[121] !== 1) return;
  if (s.honor < s.maxTrustCost) return;
  s.honor -= s.maxTrustCost;
  s.maxTrust += 10;
}

export function setSlider(s: GameState, val: number): void {
  if (Number.isFinite(val)) s.sliderPos = clampSwarmFocus(val);
}

// Artifact controls
export function activateArtifact(s: GameState, id: string): void {
  const artifactId = coerceArtifactId(id);
  if (!artifactId) return;
  const wasActive = hasActiveArtifact(s, artifactId);
  if (!activateMapArtifact(s, artifactId)) return;
  if (!wasActive) {
    const def = ARTIFACT_BY_ID.get(artifactId);
    if (def) displayMessage(s, message("log.artifactActive", { name: def.name }));
  }

  if (artifactId === A.BANACH_TARSKI_CATALYST && artifactTriggerUnused(s, artifactId)) {
    s.clips *= 10;
    s.unusedClips *= 10;
    s.unsoldClips *= 10;
    markArtifactTriggerUsed(s, artifactId);
    displayMessage(s, message("log.banachTarskiCatalystMultipliedCurrentPaperclipsBy10"));
  }

  if (artifactId === A.SUPERLUMINOUS_SUPERNOVA && artifactTriggerUnused(s, artifactId)) {
    s.creativity *= 2;
    markArtifactTriggerUsed(s, artifactId);
    displayMessage(s, message("log.superluminousSupernovaDoubledCurrentCreativity"));
  }
}

export function deactivateArtifact(s: GameState, id: string): void {
  const artifactId = coerceArtifactId(id);
  if (!artifactId) return;
  deactivateMapArtifact(s, artifactId);
}

export function warpToArtifactMapCell(s: GameState, world: number, sim: number): void {
  if (!warpToCompletedCell(s, world, sim)) return;
  displayMessage(s, message("log.warpingToWorldSimulation", { world: world, sim: sim }));
  s.resetFlag = 1;
}

function coerceArtifactId(id: string): ArtifactId | null {
  return ARTIFACT_BY_ID.has(id as ArtifactId) ? (id as ArtifactId) : null;
}

// ── Disassemble (reboot) ──────────────────────────────────────────────────
export function factoryReboot(s: GameState): void {
  s.unusedClips += s.factoryBill;
  s.factoryLevel = 0;
  s.factoryBill = 0;
  s.factoryCost = 100_000_000;
}

export function harvesterReboot(s: GameState): void {
  s.unusedClips += s.harvesterBill;
  s.harvesterLevel = 0;
  s.harvesterBill = 0;
  s.harvesterCost = 1_000_000;
}

export function wireDroneReboot(s: GameState): void {
  s.unusedClips += s.wireDroneBill;
  s.wireDroneLevel = 0;
  s.wireDroneBill = 0;
  s.wireDroneCost = 1_000_000;
}

export function farmReboot(s: GameState): void {
  s.unusedClips += s.farmBill;
  s.farmLevel = 0;
  s.farmBill = 0;
  s.farmCost = 10_000_000;
}

export function batteryReboot(s: GameState): void {
  s.unusedClips += s.batteryBill;
  s.batteryLevel = 0;
  s.batteryBill = 0;
  s.batteryCost = 1_000_000;
  s.storedPower = 0;
}

// ── Swarm ─────────────────────────────────────────────────────────────────
export function entertainSwarm(s: GameState): void {
  if (swarmStatus(s) !== 3 || s.creativity < s.entertainCost) return;
  s.creativity -= s.entertainCost;
  s.entertainCost += 10000;
  s.boredomLevel = 0;
  s.boredomFlag = 0;
  s.boredomMsg = 0;
  displayMessage(s, message("log.swarmEntertained"));
}

export function synchSwarm(s: GameState): void {
  if (swarmStatus(s) !== 5 || s.yomi < s.synchCost) return;
  s.yomi -= s.synchCost;
  s.disorgFlag = 0;
  s.disorgCounter = 0;
  s.disorgMsg = 0;
  displayMessage(s, message("log.swarmSynchronized"));
}
