import { message } from '../../i18n/message';
import { type GameState } from '../state';
import { displayMessage } from '../messages';
import { MAP_SIZE, currentSim, currentWorld, isFinalMapCell, moveAfterCompletion, type MapCompletion } from '../artifacts';
import { type Project } from './types';

function reportMapCompletion(s: GameState, completion: MapCompletion): void {
  if (completion.newlyCompleted) {
    const [world, sim] = completion.key.split(':');
    displayMessage(s, message("log.worldSimulationComplete", { world: world, sim: sim }));
  }
  if (completion.newlyCollected) {
    for (const artifact of completion.collectedArtifacts) {
      displayMessage(s, message("log.artifactSecured", { name: artifact.name }));
    }
  }
}

function completeAndMove(s: GameState, worldDelta: number, simDelta: number): void {
  reportMapCompletion(s, moveAfterCompletion(s, worldDelta, simDelta));
}

export const endingsProjects: Project[] = [
  {
    id: 140,
    title: message("projects.140.title"),
    priceTag: '',
    description: message("projects.140.description"),
    trigger: (s) => s.milestoneFlag === 15,
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[140] = 1;
    },
  },

  {
    id: 141,
    title: message("projects.141.title"),
    priceTag: '',
    description: message("projects.141.description"),
    trigger: (s) => s.projectFlags[140] === 1,
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[141] = 1;
    },
  },

  {
    id: 142,
    title: message("projects.142.title"),
    priceTag: '',
    description: message("projects.142.description"),
    trigger: (s) => s.projectFlags[141] === 1,
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[142] = 1;
    },
  },

  {
    id: 143,
    title: message("projects.143.title"),
    priceTag: '',
    description: message("projects.143.description"),
    trigger: (s) => s.projectFlags[142] === 1,
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[143] = 1;
    },
  },

  {
    id: 144,
    title: message("projects.144.title"),
    priceTag: '',
    description: message("projects.144.description"),
    trigger: (s) => s.projectFlags[143] === 1,
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[144] = 1;
    },
  },

  {
    id: 145,
    title: message("projects.145.title"),
    priceTag: '',
    description: message("projects.145.description"),
    trigger: (s) => s.projectFlags[144] === 1,
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[145] = 1;
    },
  },

  {
    id: 146,
    title: message("projects.146.title"),
    priceTag: '',
    description: message("projects.146.description"),
    trigger: (s) => s.projectFlags[145] === 1,
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[146] = 1;
    },
  },

  {
    id: 147,
    title: message("projects.147.title"),
    priceTag: '',
    description: message("projects.147.description"),
    trigger: (s) => s.projectFlags[146] === 1 && !isFinalMapCell(s),
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[147] = 1;
      if (!s.hiddenProjectIds.includes(148)) s.hiddenProjectIds.push(148);
    },
  },

  {
    id: 148,
    title: message("projects.148.title"),
    priceTag: '',
    description: message("projects.148.description"),
    trigger: (s) => s.projectFlags[146] === 1,
    cost: (s) => s.operations >= s.driftKingMessageCost,
    effect: (s) => {
      s.standardOps -= s.driftKingMessageCost;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.projectFlags[148] = 1;
      if (!s.hiddenProjectIds.includes(147)) s.hiddenProjectIds.push(147);
    },
  },

  {
    id: 200,
    title: message("projects.200.title"),
    priceTag: message("projects.200.priceTag"),
    description:
      message("projects.200.description"),
    trigger: (s) => s.projectFlags[147] === 1 && currentWorld(s) < MAP_SIZE,
    cost: (s) => s.operations >= 300000,
    effect: (s) => {
      s.projectFlags[200] = 1;
      s.standardOps -= 300000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      completeAndMove(s, 1, 0);
      displayMessage(s, message("log.enteringNewUniverse"));
      s.resetFlag = 1;
    },
  },

  {
    id: 201,
    title: message("projects.201.title"),
    priceTag: message("projects.201.priceTag"),
    description:
      message("projects.201.description"),
    trigger: (s) => s.projectFlags[147] === 1 && currentSim(s) < MAP_SIZE,
    cost: (s) => s.creativity >= 300000,
    effect: (s) => {
      s.projectFlags[201] = 1;
      s.creativity -= 300000;
      completeAndMove(s, 0, 1);
      displayMessage(s, message("log.enteringSimulatedUniverse"));
      s.resetFlag = 1;
    },
  },

  {
    id: 202,
    title: message("projects.202.title"),
    priceTag: message("projects.202.priceTag"),
    description:
      message("projects.202.description"),
    trigger: (s) => s.projectFlags[147] === 1 && currentWorld(s) > 1,
    cost: (s) => s.operations >= 300000,
    effect: (s) => {
      s.projectFlags[202] = 1;
      s.standardOps -= 300000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      completeAndMove(s, -1, 0);
      displayMessage(s, message("log.enteringPreviousUniverse"));
      s.resetFlag = 1;
    },
  },

  {
    id: 203,
    title: message("projects.203.title"),
    priceTag: message("projects.203.priceTag"),
    description:
      message("projects.203.description"),
    trigger: (s) => s.projectFlags[147] === 1 && currentSim(s) > 1,
    cost: (s) => s.creativity >= 300000,
    effect: (s) => {
      s.projectFlags[203] = 1;
      s.creativity -= 300000;
      completeAndMove(s, 0, -1);
      displayMessage(s, message("log.enteringParentUniverse"));
      s.resetFlag = 1;
    },
  },
];
