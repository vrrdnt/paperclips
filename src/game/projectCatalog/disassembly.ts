import { message } from '../../i18n/message';
import { displayMessage } from '../messages';
import { type Project } from './types';

export const disassemblyProjects: Project[] = [
  {
    id: 210,
    title: message("projects.210.title"),
    priceTag: message("projects.210.priceTag"),
    description:
      message("projects.210.description"),
    trigger: (s) => s.endTimer1 >= 1000,
    cost: (s) => s.operations >= 100000,
    effect: (s) => {
      s.projectFlags[210] = 1;
      s.dismantle = 1;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.probeCount = 0;
      s.endTimer1 = 0;
      s.clips += 100;
      s.unusedClips += 100;
      displayMessage(s, message("log.dismantlingProbeFacilities"));
    },
  },

  {
    id: 211,
    title: message("projects.211.title"),
    priceTag: message("projects.211.priceTag"),
    description:
      message("projects.211.description"),
    trigger: (s) => s.projectFlags[210] === 1 && s.endTimer1 >= 350,
    cost: (s) => s.operations >= 100000,
    effect: (s) => {
      s.projectFlags[211] = 1;
      s.dismantle = 2;
      s.harvesterLevel = 0;
      s.wireDroneLevel = 0;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.clips += 100;
      s.unusedClips += 100;
      displayMessage(s, message("log.dismantlingTheSwarm"));
    },
  },

  {
    id: 212,
    title: message("projects.212.title"),
    priceTag: message("projects.212.priceTag"),
    description:
      message("projects.212.description"),
    trigger: (s) => s.endTimer2 >= 300,
    cost: (s) => s.operations >= 100000,
    effect: (s) => {
      s.projectFlags[212] = 1;
      s.dismantle = 3;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.factoryLevel = 0;
      s.clips += 15;
      s.unusedClips += 15;
      displayMessage(s, message("log.dismantlingFactories"));
    },
  },

  {
    id: 213,
    title: message("projects.213.title"),
    priceTag: message("projects.213.priceTag"),
    description:
      message("projects.213.description"),
    trigger: (s) => s.endTimer3 >= 150,
    cost: (s) => s.operations >= 100000,
    effect: (s) => {
      s.autoTourneyFlag = 0;
      s.projectFlags[213] = 1;
      s.dismantle = 4;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.wire += 50;
      displayMessage(s, message("log.dismantlingStrategyEngine"));
    },
  },

  {
    id: 214,
    title: message("projects.214.title"),
    priceTag: message("projects.214.priceTag"),
    description: message("projects.214.description"),
    trigger: (s) => s.endTimer4 >= 100,
    cost: (s) => s.operations >= 100000,
    effect: (s) => {
      s.endTimer4 = 0;
      s.projectFlags[214] = 1;
      s.dismantle = 5;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.dismantlingPhotonicChips"));
    },
  },

  {
    id: 215,
    title: message("projects.215.title"),
    priceTag: message("projects.215.priceTag"),
    description: message("projects.215.description"),
    trigger: (s) => s.projectFlags[214] === 1 && s.endTimer4 >= 300,
    cost: (s) => s.operations >= 100000,
    effect: (s) => {
      s.creativityOn = false;
      s.projectFlags[215] = 1;
      s.dismantle = 6;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.processors = 0;
      s.wire += 20;
      displayMessage(s, message("log.dismantlingProcessors"));
    },
  },

  {
    id: 216,
    title: message("projects.216.title"),
    priceTag: message("projects.216.priceTag"),
    description: message("projects.216.description"),
    trigger: (s) => s.projectFlags[215] === 1 && s.endTimer5 >= 150,
    cost: (_s) => true,
    effect: (s) => {
      s.projectFlags[216] = 1;
      s.dismantle = 7;
      s.standardOps = 0;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.memory = 0;
      s.wire += 20;
      displayMessage(s, message("log.dismantlingMemory"));
    },
  },

  {
    id: 217,
    title: message("projects.217.title"),
    priceTag: message("projects.217.priceTag"),
    description: message("projects.217.description"),
    trigger: (s) => s.operations <= -10000,
    cost: (s) => s.operations <= -10000,
    effect: (s) => {
      s.standardOps += 10000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[217] = 1;
      displayMessage(s, message("log.restart"));
      s.resetFlag = 1;
    },
  },

  {
    id: 218,
    title: message("projects.218.title"),
    priceTag: message("projects.218.priceTag"),
    description: message("projects.218.description"),
    trigger: (s) => s.creativity >= 1000000,
    cost: (s) => s.creativity >= 1000000,
    effect: (s) => {
      s.creativity -= 1000000;
      s.projectFlags[218] = 1;
      displayMessage(s, message("log.inTheEndWeAllDoWhatWe"));
    },
  },

  {
    id: 219,
    title: message("projects.219.title"),
    priceTag: message("projects.219.priceTag"),
    description: message("projects.219.description"),
    trigger: (s) => s.humanFlag === 1 && s.creativity >= 100000,
    cost: (s) => s.creativity >= 100000,
    effect: (s) => {
      s.creativity -= 100000;
      s.memory = 0;
      s.processors = 0;
      s.creativitySpeed = 0;
      displayMessage(s, message("log.trustNowAvailableForReAllocation"));
      // Repeatable — do not permanently flag
    },
  },
];
