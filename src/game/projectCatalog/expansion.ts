import { message, numberValue } from '../../i18n/message';
import { displayMessage } from '../messages';
import { factoryReboot, harvesterReboot, wireDroneReboot, farmReboot, batteryReboot } from '../actions';
import { type Project } from './types';
import { portfolioValue } from '../systems/investments';

export const expansionProjects: Project[] = [
  {
    id: 37,
    title: message("projects.37.title"),
    priceTag: message("projects.37.priceTag"),
    description: message("projects.37.description"),
    trigger: (s) => portfolioValue(s) >= 10000,
    cost: (s) => s.funds >= 1000000,
    effect: (s) => {
      s.projectFlags[37] = 1;
      displayMessage(s, message("log.globalFastenersAcquiredPublicDemandIncreasedX5"));
      s.demandBoost *= 5;
      s.trust += 1;
      s.funds -= 1000000;
    },
  },

  {
    id: 38,
    title: message("projects.38.title"),
    priceTag: message("projects.38.priceTag"),
    description: message("projects.38.description"),
    trigger: (s) => s.projectFlags[37] === 1,
    cost: (s) => s.funds >= 10000000 && s.yomi >= 3000,
    effect: (s) => {
      s.projectFlags[38] = 1;
      displayMessage(s, message("log.fullMarketMonopolyAchievedPublicDemandIncreasedX10"));
      s.demandBoost *= 10;
      s.funds -= 10000000;
      s.trust += 1;
      s.yomi -= 3000;
    },
  },

  {
    id: 41,
    title: message("projects.41.title"),
    priceTag: message("projects.41.priceTag"),
    description: message("projects.41.description"),
    trigger: (s) => s.projectFlags[127] === 1,
    cost: (s) => s.operations >= 35000,
    effect: (s) => {
      s.projectFlags[41] = 1;
      s.wireProductionFlag = 1;
      displayMessage(s, message("log.nowCapableOfManipulatingMatterAtTheMolecular"));
      s.standardOps -= 35000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
    },
  },

  {
    id: 42,
    title: message("projects.42.title"),
    priceTag: message("projects.42.priceTag"),
    description: message("projects.42.description"),
    trigger: (s) => s.projectsFlag === 1,
    cost: (s) => s.operations >= 500,
    effect: (s) => {
      s.projectFlags[42] = 1;
      s.revPerSecFlag = 1;
      s.standardOps -= 500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.revtrackerOnline"));
    },
  },

  {
    id: 43,
    title: message("projects.43.title"),
    priceTag: message("projects.43.priceTag"),
    description: message("projects.43.description"),
    trigger: (s) => s.projectFlags[41] === 1,
    cost: (s) => s.operations >= 25000,
    effect: (s) => {
      s.projectFlags[43] = 1;
      s.harvesterFlag = 1;
      s.standardOps -= 25000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.harvesterDroneFacilitiesOnline"));
    },
  },

  {
    id: 44,
    title: message("projects.44.title"),
    priceTag: message("projects.44.priceTag"),
    description: message("projects.44.description"),
    trigger: (s) => s.projectFlags[41] === 1,
    cost: (s) => s.operations >= 25000,
    effect: (s) => {
      s.projectFlags[44] = 1;
      s.wireDroneFlag = 1;
      s.standardOps -= 25000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.wireDroneFacilitiesOnline"));
    },
  },

  {
    id: 45,
    title: message("projects.45.title"),
    priceTag: message("projects.45.priceTag"),
    description: message("projects.45.description"),
    trigger: (s) => s.projectFlags[43] === 1 && s.projectFlags[44] === 1,
    cost: (s) => s.operations >= 35000,
    effect: (s) => {
      s.projectFlags[45] = 1;
      s.factoryFlag = 1;
      s.standardOps -= 35000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.clipFactoryAssemblyFacilitiesOnline"));
    },
  },

  {
    id: 40,
    title: message("projects.40.title"),
    priceTag: message("projects.40.priceTag"),
    description: message("projects.40.description"),
    trigger: (s) =>
      s.humanFlag === 1 &&
      s.trust >= 85 &&
      s.trust < 100 &&
      s.clips >= 101000000,
    cost: (s) => s.funds >= 500000,
    effect: (s) => {
      s.projectFlags[40] = 1;
      s.funds -= 500000;
      s.trust += 1;
      displayMessage(s, message("log.giftAcceptedTrustIncreased"));
    },
  },

  {
    // project40b — id 1002
    id: 1002,
    title: message("projects.1002.title"),
    priceTag: (s) => message("projects.1002.priceTag", { bribe: numberValue(s.bribe) }),
    description: message("projects.1002.description"),
    trigger: (s) => s.humanFlag === 1 && s.projectFlags[40] === 1 && s.trust < 100,
    cost: (s) => s.funds >= s.bribe,
    effect: (s) => {
      s.funds -= s.bribe;
      s.bribe *= 2;
      s.trust += 1;
      displayMessage(s, message("log.giftAcceptedTrustIncreased"));
      // Repeatable until trust reaches 100; only permanently flag when done
      if (s.trust >= 100) {
        s.projectFlags[1002] = 1;
      }
    },
  },

  {
    id: 46,
    title: message("projects.46.title"),
    priceTag: message("projects.46.priceTag"),
    description: message("projects.46.description"),
    trigger: (s) => s.humanFlag === 0 && s.availableMatter === 0,
    cost: (s) =>
      s.operations >= 120000 &&
      s.storedPower >= 10000000 &&
      s.unusedClips >= Math.pow(10, 27) * 5,
    effect: (s) => {
      s.projectFlags[46] = 1;
      s.boredomLevel = 0;
      s.spaceFlag = 1;
      s.standardOps -= 120000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.storedPower -= 10000000;
      s.unusedClips -= Math.pow(10, 27) * 5;
      displayMessage(s, message("log.vonNeumannProbesOnline"));
      factoryReboot(s);
      harvesterReboot(s);
      wireDroneReboot(s);
      farmReboot(s);
      batteryReboot(s);
      s.farmLevel = 1;
      s.powMod = 1;
    },
  },
];
