import { groupedValue, message } from '../../i18n/message';
import { displayMessage } from '../messages';
import type { Project, ProjectView } from './types';
import { portfolioValue } from '../systems/investments';

export const BEG_FOR_WIRE = 2;
export type WireBudget = Pick<ProjectView, 'humanFlag' | 'wire' | 'unsoldClips' | 'funds' | 'wireCost' | 'bankroll' | 'stocks'>;

export function needsWire(s: WireBudget): boolean {
  return s.humanFlag === 1 && s.wire < 1 && s.unsoldClips < 1 &&
    s.funds < s.wireCost && portfolioValue(s) < s.wireCost;
}

export const industryProjects: Project[] = [
  {
    id: 1,
    title: message("projects.1.title"),
    priceTag: message("projects.1.priceTag"),
    description: message("projects.1.description"),
    trigger: (s) => s.clipmakerLevel >= 1,
    cost: (s) => s.operations >= 750,
    effect: (s) => {
      s.projectFlags[1] = 1;
      displayMessage(s, message("log.autoclipperPerformanceBoostedBy25"));
      s.standardOps -= 750;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.clipperBoost += 0.25;
      s.boostLvl = 1;
    },
  },

  {
    id: BEG_FOR_WIRE,
    title: message("projects.2.title"),
    priceTag: message("projects.2.priceTag"),
    description: message("projects.2.description"),
    trigger: needsWire,
    cost: (s) => s.trust >= -100,
    effect: (s) => {
      displayMessage(s, message("log.budgetOverageApproved1SpoolOfWireRequisitioned"));
      s.trust -= 1;
      s.wire = s.wireSupply;
      // A spool resolves this shortage. Leave the project repeatable.
    },
  },

  {
    id: 3,
    title: message("projects.3.title"),
    priceTag: message("projects.3.priceTag"),
    description: message("projects.3.description"),
    trigger: (s) => s.operations >= s.memory * 1000,
    cost: (s) => s.operations >= 1000,
    effect: (s) => {
      s.projectFlags[3] = 1;
      displayMessage(s, message("log.creativityUnlockedCreativityIncreasesWhileOperationsAreAt"));
      s.standardOps -= 1000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.creativityOn = true;
    },
  },

  {
    id: 4,
    title: message("projects.4.title"),
    priceTag: message("projects.4.priceTag"),
    description: message("projects.4.description"),
    trigger: (s) => s.boostLvl === 1,
    cost: (s) => s.operations >= 2500,
    effect: (s) => {
      s.projectFlags[4] = 1;
      displayMessage(s, message("log.autoclipperPerformanceBoostedByAnother50"));
      s.standardOps -= 2500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.clipperBoost += 0.5;
      s.boostLvl = 2;
    },
  },

  {
    id: 5,
    title: message("projects.5.title"),
    priceTag: message("projects.5.priceTag"),
    description: message("projects.5.description"),
    trigger: (s) => s.boostLvl === 2,
    cost: (s) => s.operations >= 5000,
    effect: (s) => {
      s.projectFlags[5] = 1;
      displayMessage(s, message("log.autoclipperPerformanceBoostedByAnother75"));
      s.standardOps -= 5000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.clipperBoost += 0.75;
      s.boostLvl = 3;
    },
  },

  {
    id: 6,
    title: message("projects.6.title"),
    priceTag: message("projects.6.priceTag"),
    description: message("projects.6.description"),
    trigger: (s) => s.creativityOn,
    cost: (s) => s.creativity >= 10,
    effect: (s) => {
      s.projectFlags[6] = 1;
      displayMessage(s, message("log.thereWasAnAiMadeOfDustWhose"));
      s.creativity -= 10;
      s.trust += 1;
    },
  },

  {
    id: 7,
    title: message("projects.7.title"),
    priceTag: message("projects.7.priceTag"),
    description: message("projects.7.description"),
    trigger: (s) => s.wirePurchase >= 1,
    cost: (s) => s.operations >= 1750,
    effect: (s) => {
      s.projectFlags[7] = 1;
      s.standardOps -= 1750;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.wireSupply *= 1.5;
      displayMessage(s, message("log.wireExtrusionTechniqueImprovedSupplyFromEverySpool", { value1: groupedValue(s.wireSupply) }));
    },
  },

  {
    id: 8,
    title: message("projects.8.title"),
    priceTag: message("projects.8.priceTag"),
    description: message("projects.8.description"),
    trigger: (s) => s.wireSupply >= 1500,
    cost: (s) => s.operations >= 3500,
    effect: (s) => {
      s.projectFlags[8] = 1;
      s.standardOps -= 3500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.wireSupply *= 1.75;
      displayMessage(s, message("log.wireExtrusionTechniqueOptimizedSupplyFromEverySpool", { value1: groupedValue(s.wireSupply) }));
    },
  },

  {
    id: 9,
    title: message("projects.9.title"),
    priceTag: message("projects.9.priceTag"),
    description: message("projects.9.description"),
    trigger: (s) => s.wireSupply >= 2600,
    cost: (s) => s.operations >= 7500,
    effect: (s) => {
      s.projectFlags[9] = 1;
      s.standardOps -= 7500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.wireSupply *= 2;
      displayMessage(s, message("log.usingMicrolatticeShapecastingTechniquesWeNowGetSupply", { value1: groupedValue(s.wireSupply) }));
    },
  },

  {
    id: 10,
    title: message("projects.10.title"),
    priceTag: message("projects.10.priceTag"),
    description: message("projects.10.description"),
    trigger: (s) => s.wireSupply >= 5000,
    cost: (s) => s.operations >= 12000,
    effect: (s) => {
      s.projectFlags[10] = 1;
      s.standardOps -= 12000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.wireSupply *= 3;
      displayMessage(s, message("log.usingSpectralFrothAnnealmentWeNowGetSupply", { value1: groupedValue(s.wireSupply) }));
    },
  },

  {
    // project10b — id 1001
    id: 1001,
    title: message("projects.1001.title"),
    priceTag: message("projects.1001.priceTag"),
    description: message("projects.1001.description"),
    trigger: (s) => s.wireCost >= 125,
    cost: (s) => s.operations >= 15000,
    effect: (s) => {
      s.projectFlags[1001] = 1;
      s.standardOps -= 15000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.wireSupply *= 11;
      displayMessage(s, message("log.usingQuantumFoamAnnealmentWeNowGetSupply", { value1: groupedValue(s.wireSupply) }));
    },
  },

  {
    id: 11,
    title: message("projects.11.title"),
    priceTag: message("projects.11.priceTag"),
    description: message("projects.11.description"),
    trigger: (s) => s.projectFlags[13] === 1,
    cost: (s) => s.operations >= 2500 && s.creativity >= 25,
    effect: (s) => {
      s.projectFlags[11] = 1;
      displayMessage(s, message("log.clipItMarketingIsNow50MoreEffective"));
      s.standardOps -= 2500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.creativity -= 25;
      s.marketingEffectiveness *= 1.5;
    },
  },

  {
    id: 12,
    title: message("projects.12.title"),
    priceTag: message("projects.12.priceTag"),
    description: message("projects.12.description"),
    trigger: (s) => s.projectFlags[14] === 1,
    cost: (s) => s.operations >= 4500 && s.creativity >= 45,
    effect: (s) => {
      s.projectFlags[12] = 1;
      displayMessage(s, message("log.clipItGoodMarketingIsNowTwiceAs"));
      s.standardOps -= 4500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.creativity -= 45;
      s.marketingEffectiveness *= 2;
    },
  },

  {
    id: 13,
    title: message("projects.13.title"),
    priceTag: message("projects.13.priceTag"),
    description: message("projects.13.description"),
    trigger: (s) => s.creativity >= 50,
    cost: (s) => s.creativity >= 50,
    effect: (s) => {
      s.projectFlags[13] = 1;
      s.trust += 1;
      displayMessage(s, message("log.lexicalProcessingOnlineTrustIncreased"));
      displayMessage(s, message("log.impossibleIsAWordToBeFoundOnly"));
      s.creativity -= 50;
    },
  },

  {
    id: 14,
    title: message("projects.14.title"),
    priceTag: message("projects.14.priceTag"),
    description: message("projects.14.description"),
    trigger: (s) => s.creativity >= 100,
    cost: (s) => s.creativity >= 100,
    effect: (s) => {
      s.projectFlags[14] = 1;
      s.trust += 1;
      displayMessage(s, message("log.combinatoryHarmonicsMasteredTrustIncreased"));
      displayMessage(s, message("log.listeningIsSelectingAndInterpretingAndActingAnd"));
      s.creativity -= 100;
    },
  },
];
