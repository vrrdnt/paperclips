import { groupedValue, message } from '../../i18n/message';
import { displayMessage } from '../messages';
import { A, activeArtifactMultiplier, hasActiveArtifact } from '../artifacts';
import { type Project } from './types';
import { canLaunchProbe } from '../probes';

export const swarmProjects: Project[] = [
  {
    id: 100,
    title: message("projects.100.title"),
    priceTag: message("projects.100.priceTag"),
    description: message("projects.100.description"),
    trigger: (s) => s.factoryLevel >= 10,
    cost: (s) => s.operations >= 80000,
    effect: (s) => {
      s.projectFlags[100] = 1;
      s.standardOps -= 80000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.factoryRate *= 100;
      displayMessage(s, message("log.factoryUpgradesCompleteClipCreationRateNow100x"));
    },
  },

  {
    id: 101,
    title: message("projects.101.title"),
    priceTag: message("projects.101.priceTag"),
    description: message("projects.101.description"),
    trigger: (s) => s.factoryLevel >= 20,
    cost: (s) => s.operations >= 85000,
    effect: (s) => {
      s.projectFlags[101] = 1;
      s.standardOps -= 85000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.factoryRate *= 1000;
      displayMessage(s, message("log.factoriesNowSynchronizedAtHyperspeedClipCreationRate"));
    },
  },

  {
    id: 102,
    title: message("projects.102.title"),
    priceTag: message("projects.102.priceTag"),
    description: message("projects.102.description"),
    trigger: (s) => s.factoryLevel >= 50,
    cost: (s) => s.unusedClips >= 1e21,
    effect: (s) => {
      s.projectFlags[102] = 1;
      s.unusedClips -= 1e21;
      s.factoryBoost = 1000;
      displayMessage(s, message("log.selfCorrectingFactoriesOnlineEachFactoryAddedTo"));
    },
  },

  {
    id: 110,
    title: message("projects.110.title"),
    priceTag: message("projects.110.priceTag"),
    description: message("projects.110.description"),
    trigger: (s) => s.harvesterLevel + s.wireDroneLevel >= 500,
    cost: (s) => s.operations >= 80000,
    effect: (s) => {
      s.projectFlags[110] = 1;
      s.standardOps -= 80000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.harvesterRate *= 100;
      s.wireDroneRate *= 100;
      displayMessage(s, message("log.droneRepulsionOnlineHarvestingWireCreationRatesAre"));
    },
  },

  {
    id: 111,
    title: message("projects.111.title"),
    priceTag: message("projects.111.priceTag"),
    description: message("projects.111.description"),
    trigger: (s) => s.harvesterLevel + s.wireDroneLevel >= 5000,
    cost: (s) => s.operations >= 100000,
    effect: (s) => {
      s.projectFlags[111] = 1;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.harvesterRate *= 1000;
      s.wireDroneRate *= 1000;
      displayMessage(s, message("log.droneAlignmentOnlineHarvestingWireCreationRatesAre"));
    },
  },

  {
    id: 112,
    title: message("projects.112.title"),
    priceTag: message("projects.112.priceTag"),
    description: message("projects.112.description"),
    trigger: (s) => s.harvesterLevel + s.wireDroneLevel >= 50000,
    cost: (s) => s.yomi >= 50000,
    effect: (s) => {
      s.projectFlags[112] = 1;
      s.yomi -= 50000;
      s.droneBoost = 2;
      displayMessage(s, message("log.adversarialCohesionOnlineEachDroneAddedToThe"));
    },
  },

  {
    id: 118,
    title: message("projects.118.title"),
    priceTag: message("projects.118.priceTag"),
    description: message("projects.118.description"),
    trigger: (s) => s.strategyEngineFlag === 1 && s.trust >= 90,
    cost: (s) => s.creativity >= 50000,
    effect: (s) => {
      s.projectFlags[118] = 1;
      s.autoTourneyFlag = 1;
      s.creativity -= 50000;
      displayMessage(s, message("log.autotourneyOnline"));
    },
  },

  {
    id: 119,
    title: message("projects.119.title"),
    priceTag: message("projects.119.priceTag"),
    description: message("projects.119.description"),
    trigger: (s) => s.strategies.length >= 8,
    cost: (s) => s.creativity >= 25000,
    effect: (s) => {
      s.projectFlags[119] = 1;
      s.creativity -= 25000;
      s.yomiBoost = 2;
      s.newTourneyCost = 16000;
      displayMessage(s, message("log.yomiProductionDoubled"));
    },
  },

  {
    id: 120,
    title: message("projects.120.title"),
    priceTag: message("projects.120.priceTag"),
    description: message("projects.120.description"),
    trigger: (s) => s.projectFlags[131] === 1 && s.probesLostCombat >= 10000000,
    cost: (s) => s.operations >= 175000 && s.yomi >= 45000,
    effect: (s) => {
      s.projectFlags[120] = 1;
      s.standardOps -= 175000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.yomi -= 45000;
      displayMessage(s, message("log.oodaLoopRoutinesUploadedProbeSpeedNowAffects"));
    },
  },

  {
    id: 121,
    title: message("projects.121.title"),
    priceTag: message("projects.121.priceTag"),
    description: message("projects.121.description"),
    trigger: (s) => s.probesLostCombat >= 10000000,
    cost: (s) => s.creativity >= 225000,
    effect: (s) => {
      s.projectFlags[121] = 1;
      s.creativity -= 225000;
      displayMessage(s, message("log.whatIHaveDoneUpToThisIs"));
    },
  },

  {
    id: 125,
    title: message("projects.125.title"),
    priceTag: message("projects.125.priceTag"),
    description: message("projects.125.description"),
    trigger: (s) => s.farmLevel >= 30,
    cost: (s) => s.creativity >= 20000,
    effect: (s) => {
      s.projectFlags[125] = 1;
      s.momentum = 1;
      s.creativity -= 20000;
      displayMessage(s, message("log.activitActivitVitesse"));
    },
  },

  {
    id: 126,
    title: message("projects.126.title"),
    priceTag: message("projects.126.priceTag"),
    description: message("projects.126.description"),
    trigger: (s) => s.harvesterLevel + s.wireDroneLevel >= 200,
    cost: (s) => s.yomi >= 36000,
    effect: (s) => {
      s.projectFlags[126] = 1;
      s.swarmFlag = 1;
      s.yomi -= 36000;
      displayMessage(s, message("log.swarmComputingOnline"));
    },
  },

  {
    id: 127,
    title: message("projects.127.title"),
    priceTag: message("projects.127.priceTag"),
    description: message("projects.127.description"),
    trigger: (s) => s.tothFlag === 1,
    cost: (s) => s.operations >= 40000,
    effect: (s) => {
      s.projectFlags[127] = 1;
      s.standardOps -= 40000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.powerGridOnline"));
    },
  },

  {
    id: 128,
    title: message("projects.128.title"),
    priceTag: message("projects.128.priceTag"),
    description: message("projects.128.description"),
    trigger: (s) =>
      s.spaceFlag === 1 &&
      s.strategies.length >= 8 &&
      s.probeTrustCost > s.yomi,
    cost: (s) => s.creativity >= 175000,
    effect: (s) => {
      s.projectFlags[128] = 1;
      s.creativity -= 175000;
      displayMessage(s, message("log.theObjectOfWarIsVictoryTheObject"));
    },
  },

  {
    id: 129,
    title: message("projects.129.title"),
    priceTag: message("projects.129.priceTag"),
    description: message("projects.129.description"),
    trigger: (s) => s.probesLostHazards >= 100,
    cost: (s) => s.operations >= 125000,
    effect: (s) => {
      s.projectFlags[129] = 1;
      s.standardOps -= 125000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.improvedProbeHullGeometryHazardDamageReducedBy"));
    },
  },

  {
    id: 130,
    title: message("projects.130.title"),
    priceTag: message("projects.130.priceTag"),
    description: message("projects.130.description"),
    trigger: (s) =>
      s.spaceFlag === 1 && s.harvesterLevel + s.wireDroneLevel >= 2,
    cost: (s) => s.operations >= 100000,
    effect: (s) => {
      s.projectFlags[130] = 1;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.swarmComputingBackOnline"));
    },
  },

  {
    id: 131,
    title: message("projects.131.title"),
    priceTag: message("projects.131.priceTag"),
    description: message("projects.131.description"),
    trigger: (s) => s.probesLostCombat >= 1,
    cost: (s) => s.operations >= 150000,
    effect: (s) => {
      s.projectFlags[131] = 1;
      s.standardOps -= 150000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.thereIsAJoyInDanger"));
    },
  },

  {
    id: 132,
    title: message("projects.132.title"),
    priceTag: message("projects.132.priceTag"),
    description: message("projects.132.description"),
    trigger: (s) => s.projectFlags[121] === 1,
    cost: (s) =>
      s.operations >= 250000 &&
      s.creativity >= 125000 &&
      s.unusedClips >= Math.pow(10, 30) * 50,
    effect: (s) => {
      s.projectFlags[132] = 1;
      s.standardOps -= 250000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.creativity -= 125000;
      s.unusedClips -= Math.pow(10, 30) * 50;
      s.honor += 50000;
      if (hasActiveArtifact(s, A.SIERPINSKIS_COMPASS)) {
        s.yomi *= 2;
        displayMessage(s, message("log.sierpinskiSCompassDoubledCurrentYomi"));
      }
      displayMessage(s, message("log.aGreatBuildingMustBeginWithTheUnmeasurable"));
    },
  },

  {
    id: 133,
    title: (s) => message("projects.133.title", { threnodyDisplayTitle: s.threnodyDisplayTitle }),
    priceTag: (s) => message("projects.133.priceTag", { value1: groupedValue(s.threnodyCost), value2: groupedValue(2 * (s.threnodyCost / 5)) }),
    description: message("projects.133.description"),
    trigger: (s) =>
      s.projectFlags[121] === 1 && s.probeTrustUsed === s.maxTrust,
    cost: (s) =>
      s.yomi >= 2 * (s.threnodyCost / 5) && s.creativity >= s.threnodyCost,
    effect: (s) => {
      s.creativity -= s.threnodyCost;
      s.yomi -= 2 * (s.threnodyCost / 5);
      s.threnodyCost += 10000;
      s.threnodyDisplayTitle = s.threnodyTitle;
      s.honor += 10000 * activeArtifactMultiplier(s, A.POLYPHASE_QUADRATURE_TRANSFORM);
      displayMessage(s, message("log.deepListeningIsListeningInEveryPossibleWay"));
      // Repeatable — do not permanently flag
    },
  },

  {
    id: 134,
    title: message("projects.134.title"),
    priceTag: message("projects.134.priceTag"),
    description: message("projects.134.description"),
    trigger: (s) => s.projectFlags[121] === 1,
    cost: (s) => s.operations >= 200000 && s.yomi >= 30000,
    effect: (s) => {
      s.projectFlags[134] = 1;
      s.standardOps -= 200000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.yomi -= 30000;
      displayMessage(s, message("log.neverInterruptYourEnemyWhenHeIsMaking"));
    },
  },

  {
    id: 135,
    title: message("projects.135.title"),
    priceTag: message("projects.135.priceTag"),
    description: message("projects.135.description"),
    trigger: (s) =>
      s.spaceFlag === 1 &&
      s.probeCount === 0 &&
      !canLaunchProbe(s) &&
      s.milestoneFlag < 15,
    cost: (s) => s.memory >= 10,
    effect: (s) => {
      s.unusedClips += Math.pow(10, 18) * 10000;
      s.memory -= 10;
      displayMessage(s, message("log.releaseTheRelease"));
      // Repeatable — do not permanently flag
    },
  },
];
