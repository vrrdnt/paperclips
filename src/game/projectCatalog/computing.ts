import { groupedValue, message } from '../../i18n/message';
import { displayMessage } from '../messages';
import { type Project } from './types';

export const computingProjects: Project[] = [
  {
    id: 50,
    title: message("projects.50.title"),
    priceTag: message("projects.50.priceTag"),
    description: message("projects.50.description"),
    trigger: (s) => s.processors >= 5,
    cost: (s) => s.operations >= 10000,
    effect: (s) => {
      s.projectFlags[50] = 1;
      s.qFlag = 1;
      s.standardOps -= 10000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.quantumComputingOnline"));
    },
  },

  {
    id: 51,
    title: message("projects.51.title"),
    priceTag: (s) => message("projects.51.priceTag", { value1: groupedValue(s.qChipCost) }),
    description: message("projects.51.description"),
    trigger: (s) => s.projectFlags[50] === 1,
    cost: (s) => s.operations >= s.qChipCost,
    effect: (s) => {
      s.standardOps -= s.qChipCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.qChipCost += 5000;
      if (s.nextQchip < s.qChips.length) {
        // Activation does not grant a full-amplitude pulse. The next quantum
        // tick sets the chip's value from the running wave, as in the original.
        s.qChips[s.nextQchip] = 0;
      }
      s.nextQchip += 1;
      displayMessage(s, message("log.photonicChipAdded"));
      // Permanently flag when all chip slots are filled
      if (s.nextQchip >= s.qChips.length) {
        s.projectFlags[51] = 1;
      }
    },
  },

  {
    id: 60,
    title: message("projects.60.title"),
    priceTag: message("projects.60.priceTag"),
    description: message("projects.60.description"),
    trigger: (s) => s.projectFlags[20] === 1,
    cost: (s) => s.operations >= 15000,
    effect: (s) => {
      s.projectFlags[60] = 1;
      s.standardOps -= 15000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      if (!s.strategies.includes('A100')) s.strategies.push('A100');
      displayMessage(s, message("log.a100AddedToStrategyPool"));
      s.newTourneyCost += 1000;
    },
  },

  {
    id: 61,
    title: message("projects.61.title"),
    priceTag: message("projects.61.priceTag"),
    description: message("projects.61.description"),
    trigger: (s) => s.projectFlags[60] === 1,
    cost: (s) => s.operations >= 17500,
    effect: (s) => {
      s.projectFlags[61] = 1;
      s.standardOps -= 17500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      if (!s.strategies.includes('B100')) s.strategies.push('B100');
      displayMessage(s, message("log.b100AddedToStrategyPool"));
      s.newTourneyCost += 1000;
    },
  },

  {
    id: 62,
    title: message("projects.62.title"),
    priceTag: message("projects.62.priceTag"),
    description: message("projects.62.description"),
    trigger: (s) => s.projectFlags[61] === 1,
    cost: (s) => s.operations >= 20000,
    effect: (s) => {
      s.projectFlags[62] = 1;
      s.standardOps -= 20000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      if (!s.strategies.includes('GREEDY')) s.strategies.push('GREEDY');
      displayMessage(s, message("log.greedyAddedToStrategyPool"));
      s.newTourneyCost += 1000;
    },
  },

  {
    id: 63,
    title: message("projects.63.title"),
    priceTag: message("projects.63.priceTag"),
    description: message("projects.63.description"),
    trigger: (s) => s.projectFlags[62] === 1,
    cost: (s) => s.operations >= 22500,
    effect: (s) => {
      s.projectFlags[63] = 1;
      s.standardOps -= 22500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      if (!s.strategies.includes('GENEROUS')) s.strategies.push('GENEROUS');
      displayMessage(s, message("log.generousAddedToStrategyPool"));
      s.newTourneyCost += 1000;
    },
  },

  {
    id: 64,
    title: message("projects.64.title"),
    priceTag: message("projects.64.priceTag"),
    description: message("projects.64.description"),
    trigger: (s) => s.projectFlags[63] === 1,
    cost: (s) => s.operations >= 25000,
    effect: (s) => {
      s.projectFlags[64] = 1;
      s.standardOps -= 25000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      if (!s.strategies.includes('MINIMAX')) s.strategies.push('MINIMAX');
      displayMessage(s, message("log.minimaxAddedToStrategyPool"));
      s.newTourneyCost += 1000;
    },
  },

  {
    id: 65,
    title: message("projects.65.title"),
    priceTag: message("projects.65.priceTag"),
    description: message("projects.65.description"),
    trigger: (s) => s.projectFlags[64] === 1,
    cost: (s) => s.operations >= 30000,
    effect: (s) => {
      s.projectFlags[65] = 1;
      s.standardOps -= 30000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      if (!s.strategies.includes('TIT FOR TAT')) s.strategies.push('TIT FOR TAT');
      displayMessage(s, message("log.titForTatAddedToStrategyPool"));
      s.newTourneyCost += 1000;
    },
  },

  {
    id: 66,
    title: message("projects.66.title"),
    priceTag: message("projects.66.priceTag"),
    description: message("projects.66.description"),
    trigger: (s) => s.projectFlags[65] === 1,
    cost: (s) => s.operations >= 32500,
    effect: (s) => {
      s.projectFlags[66] = 1;
      s.standardOps -= 32500;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      if (!s.strategies.includes('BEAT LAST')) s.strategies.push('BEAT LAST');
      displayMessage(s, message("log.beatLastAddedToStrategyPool"));
      s.newTourneyCost += 1000;
    },
  },
];
