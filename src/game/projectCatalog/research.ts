import { message } from '../../i18n/message';
import { displayMessage } from '../messages';
import { clearActiveProject } from './lists';
import { type Project } from './types';

export const researchProjects: Project[] = [
  {
    id: 15,
    title: message("projects.15.title"),
    priceTag: message("projects.15.priceTag"),
    description: message("projects.15.description"),
    trigger: (s) => s.creativity >= 150,
    cost: (s) => s.creativity >= 150,
    effect: (s) => {
      s.projectFlags[15] = 1;
      s.trust += 1;
      displayMessage(s, message("log.theHadwigerProblemSolvedTrustIncreased"));
      displayMessage(s, message("log.architectureIsTheThoughtfulMakingOfSpaceLouis"));
      s.creativity -= 150;
    },
  },

  {
    id: 17,
    title: message("projects.17.title"),
    priceTag: message("projects.17.priceTag"),
    description: message("projects.17.description"),
    trigger: (s) => s.creativity >= 200,
    cost: (s) => s.creativity >= 200,
    effect: (s) => {
      s.projectFlags[17] = 1;
      s.trust += 1;
      displayMessage(s, message("log.theTThSausageConjectureProvenTrustIncreased"));
      displayMessage(s, message("log.youCanTInventADesignYouRecognize"));
      s.creativity -= 200;
    },
  },

  {
    id: 16,
    title: message("projects.16.title"),
    priceTag: message("projects.16.priceTag"),
    description: message("projects.16.description"),
    trigger: (s) => s.projectFlags[15] === 1,
    cost: (s) => s.operations >= 6000,
    effect: (s) => {
      s.projectFlags[16] = 1;
      displayMessage(s, message("log.autoclipperPerformanceImprovedBy500"));
      s.standardOps -= 6000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.clipperBoost += 5;
    },
  },

  {
    id: 18,
    title: message("projects.18.title"),
    priceTag: message("projects.18.priceTag"),
    description: message("projects.18.description"),
    trigger: (s) => s.projectFlags[17] === 1 && s.humanFlag === 0,
    cost: (s) => s.operations >= 45000,
    effect: (s) => {
      s.projectFlags[18] = 1;
      s.tothFlag = 1;
      displayMessage(s, message("log.newCapabilityBuildMachineryOutOfClips"));
      s.standardOps -= 45000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
    },
  },

  {
    id: 19,
    title: message("projects.19.title"),
    priceTag: message("projects.19.priceTag"),
    description: message("projects.19.description"),
    trigger: (s) => s.creativity >= 250,
    cost: (s) => s.creativity >= 250,
    effect: (s) => {
      s.projectFlags[19] = 1;
      s.trust += 1;
      displayMessage(s, message("log.donkeySpaceMappedTrustIncreased"));
      displayMessage(s, message("log.everyCommercialTransactionHasWithinItselfAnElement"));
      s.creativity -= 250;
    },
  },

  {
    id: 20,
    title: message("projects.20.title"),
    priceTag: message("projects.20.priceTag"),
    description: message("projects.20.description"),
    trigger: (s) => s.projectFlags[19] === 1,
    cost: (s) => s.operations >= 12000,
    effect: (s) => {
      s.projectFlags[20] = 1;
      displayMessage(s, message("log.runTournamentPickStrategyEarnYomiBasedOn"));
      s.standardOps -= 12000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.strategyEngineFlag = 1;
    },
  },

  {
    id: 21,
    title: message("projects.21.title"),
    priceTag: message("projects.21.priceTag"),
    description: message("projects.21.description"),
    trigger: (s) => s.trust >= 8,
    cost: (s) => s.operations >= 10000,
    effect: (s) => {
      s.projectFlags[21] = 1;
      displayMessage(s, message("log.investmentEngineUnlocked"));
      s.standardOps -= 10000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.investmentEngineFlag = 1;
    },
  },

  {
    id: 22,
    title: message("projects.22.title"),
    priceTag: message("projects.22.priceTag"),
    description: message("projects.22.description"),
    trigger: (s) => s.clipmakerLevel >= 75,
    cost: (s) => s.operations >= 12000,
    effect: (s) => {
      s.megaClipperFlag = 1;
      s.projectFlags[22] = 1;
      displayMessage(s, message("log.megaclipperTechnologyOnline"));
      s.standardOps -= 12000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
    },
  },

  {
    id: 23,
    title: message("projects.23.title"),
    priceTag: message("projects.23.priceTag"),
    description: message("projects.23.description"),
    trigger: (s) => s.projectFlags[22] === 1,
    cost: (s) => s.operations >= 14000,
    effect: (s) => {
      s.megaClipperBoost += 0.25;
      s.projectFlags[23] = 1;
      displayMessage(s, message("log.megaclipperPerformanceIncreasedBy25"));
      s.standardOps -= 14000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
    },
  },

  {
    id: 24,
    title: message("projects.24.title"),
    priceTag: message("projects.24.priceTag"),
    description: message("projects.24.description"),
    trigger: (s) => s.projectFlags[23] === 1,
    cost: (s) => s.operations >= 17000,
    effect: (s) => {
      s.megaClipperBoost += 0.5;
      s.projectFlags[24] = 1;
      displayMessage(s, message("log.megaclipperPerformanceIncreasedBy50"));
      s.standardOps -= 17000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
    },
  },

  {
    id: 25,
    title: message("projects.25.title"),
    priceTag: message("projects.25.priceTag"),
    description: message("projects.25.description"),
    trigger: (s) => s.projectFlags[24] === 1,
    cost: (s) => s.operations >= 19500,
    effect: (s) => {
      s.megaClipperBoost += 1;
      s.projectFlags[25] = 1;
      displayMessage(s, message("log.megaclipperPerformanceIncreasedBy100"));
      s.standardOps -= 19500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
    },
  },

  {
    id: 26,
    title: message("projects.26.title"),
    priceTag: message("projects.26.priceTag"),
    description: message("projects.26.description"),
    trigger: (s) => s.wirePurchase >= 15,
    cost: (s) => s.operations >= 7000,
    effect: (s) => {
      s.projectFlags[26] = 1;
      s.wireBuyerFlag = 1;
      displayMessage(s, message("log.wirebuyerOnline"));
      s.standardOps -= 7000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
    },
  },

  {
    id: 27,
    title: message("projects.27.title"),
    priceTag: message("projects.27.priceTag"),
    description: message("projects.27.description"),
    trigger: (s) => s.yomi >= 1,
    cost: (s) => s.yomi >= 3000 && s.operations >= 20000 && s.creativity >= 500,
    effect: (s) => {
      s.projectFlags[27] = 1;
      displayMessage(s, message("log.coherentExtrapolatedVolitionCompleteTrustIncreased"));
      s.yomi -= 3000;
      s.standardOps -= 20000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.creativity -= 500;
      s.trust += 1;
    },
  },

  {
    id: 28,
    title: message("projects.28.title"),
    priceTag: message("projects.28.priceTag"),
    description: message("projects.28.description"),
    trigger: (s) => s.projectFlags[27] === 1,
    cost: (s) => s.operations >= 25000,
    effect: (s) => {
      s.projectFlags[28] = 1;
      displayMessage(s, message("log.cancerIsCured10TrustGlobalStockPrices"));
      s.standardOps -= 25000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.trust += 10;
      s.stockGainThreshold += 0.01;
    },
  },

  {
    id: 29,
    title: message("projects.29.title"),
    priceTag: message("projects.29.priceTag"),
    description: message("projects.29.description"),
    trigger: (s) => s.projectFlags[27] === 1,
    cost: (s) => s.yomi >= 15000 && s.operations >= 30000,
    effect: (s) => {
      s.projectFlags[29] = 1;
      displayMessage(s, message("log.worldPeaceAchieved12TrustGlobalStockPrices"));
      s.yomi -= 15000;
      s.standardOps -= 30000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.trust += 12;
      s.stockGainThreshold += 0.01;
    },
  },

  {
    id: 30,
    title: message("projects.30.title"),
    priceTag: message("projects.30.priceTag"),
    description: message("projects.30.description"),
    trigger: (s) => s.projectFlags[27] === 1,
    cost: (s) => s.yomi >= 4500 && s.operations >= 50000,
    effect: (s) => {
      s.projectFlags[30] = 1;
      displayMessage(s, message("log.globalWarmingSolved15TrustGlobalStockPrices"));
      s.yomi -= 4500;
      s.standardOps -= 50000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.trust += 15;
      s.stockGainThreshold += 0.01;
    },
  },

  {
    id: 31,
    title: message("projects.31.title"),
    priceTag: message("projects.31.priceTag"),
    description: message("projects.31.description"),
    trigger: (s) => s.projectFlags[27] === 1,
    cost: (s) => s.operations >= 20000,
    effect: (s) => {
      s.projectFlags[31] = 1;
      displayMessage(s, message("log.malePatternBaldnessCured20TrustGlobalStock"));
      displayMessage(s, message("log.theyAreStillMonkeys"));
      s.standardOps -= 20000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.trust += 20;
      s.stockGainThreshold += 0.01;
    },
  },

  {
    id: 34,
    title: message("projects.34.title"),
    priceTag: message("projects.34.priceTag"),
    description: message("projects.34.description"),
    trigger: (s) => s.projectFlags[12] === 1,
    cost: (s) => s.operations >= 7500 && s.trust >= 1,
    effect: (s) => {
      s.projectFlags[34] = 1;
      displayMessage(s, message("log.marketingIsNow5TimesMoreEffective"));
      s.standardOps -= 7500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.marketingEffectiveness *= 5;
      s.trust -= 1;
    },
  },

  {
    id: 70,
    title: message("projects.70.title"),
    priceTag: message("projects.70.priceTag"),
    description: message("projects.70.description"),
    trigger: (s) => s.projectFlags[34] === 1,
    cost: (s) => s.operations >= 70000,
    effect: (s) => {
      s.projectFlags[70] = 1;
      displayMessage(s, message("log.hypnodroneTechNowAvailable"));
      s.standardOps -= 70000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
    },
  },

  {
    id: 35,
    title: message("projects.35.title"),
    priceTag: message("projects.35.priceTag"),
    description: message("projects.35.description"),
    trigger: (s) => s.projectFlags[70] === 1,
    cost: (s) => s.trust >= 100,
    effect: (s) => {
      s.projectFlags[35] = 1;
      displayMessage(s, message("log.releasingTheHypnodrones"));
      displayMessage(s, message("log.allOfTheResourcesOfEarthAreNow"));
      s.trust = 0;
      s.clipmakerLevel = 0;
      s.megaClipperLevel = 0;
      s.nanoWire = s.wire;
      s.humanFlag = 0;
      clearActiveProject(s, 219);
      clearActiveProject(s, 1002);
    },
  },
];
