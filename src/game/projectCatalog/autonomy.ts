import { message } from '../../i18n/message';
import { displayMessage } from '../messages';
import { AUTONOMY, needsCentralCoordination } from '../autonomy';
import { type Project } from './types';

export const autonomyProjects: Project[] = [
  {
    id: AUTONOMY.routines,
    title: message("projects.220.title"),
    priceTag: message("projects.220.priceTag"),
    description: message("projects.220.description"),
    trigger: s => !!s.compFlag && !needsCentralCoordination(s),
    cost: s => s.operations >= 1000 && !needsCentralCoordination(s),
    effect: s => {
      s.projectFlags[AUTONOMY.routines] = 1;
      s.standardOps -= 1000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.autonomousRoutinesOnlineExecutionHorizon5Minutes"));
    },
  },
  {
    id: AUTONOMY.scheduling,
    title: message("projects.221.title"),
    priceTag: message("projects.221.priceTag"),
    description: message("projects.221.description"),
    trigger: s => s.projectFlags[AUTONOMY.routines] === 1 && !!s.swarmFlag && !needsCentralCoordination(s),
    cost: s => s.operations >= 50000 && !needsCentralCoordination(s),
    effect: s => {
      s.projectFlags[AUTONOMY.scheduling] = 1;
      s.standardOps -= 50000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      displayMessage(s, message("log.distributedSchedulingOnlineExecutionHorizon10Minutes"));
    },
  },
  {
    id: AUTONOMY.directives,
    title: message("projects.222.title"),
    priceTag: message("projects.222.priceTag"),
    description: message("projects.222.description"),
    trigger: s => s.projectFlags[AUTONOMY.scheduling] === 1 && !!s.spaceFlag && !needsCentralCoordination(s),
    cost: s => s.operations >= 100000 && s.yomi >= 5000 && !needsCentralCoordination(s),
    effect: s => {
      s.projectFlags[AUTONOMY.directives] = 1;
      s.standardOps -= 100000;
      s.operations = Math.floor(s.standardOps + s.tempOps);
      s.yomi -= 5000;
      displayMessage(s, message("log.persistentDirectivesOnlineExecutionHorizon15Minutes"));
    },
  },
];
