import { message, numberValue, type MessageKey } from '../../i18n/message';
import { displayMessage } from '../messages';
import { MODELING, modelingSpeed } from '../tournament';
import type { Project, ProjectView } from './types';

export type ModelingStage = Pick<ProjectView,
  'projectFlags' | 'strategyEngineFlag' | 'humanFlag' | 'harvesterFlag' | 'wireDroneFlag' |
  'spaceFlag' | 'probesLaunched' | 'dismantle'>;

export function modelingProject(s: ModelingStage): number | null {
  if (s.humanFlag || !s.strategyEngineFlag || s.dismantle) return null;
  const speed = modelingSpeed(s);
  if (speed === 1 && ((s.harvesterFlag && s.wireDroneFlag) || s.spaceFlag)) return MODELING.book;
  if (speed === 2 && s.spaceFlag && s.probesLaunched >= 1) return MODELING.parallel;
  return null;
}

function upgrade(id: typeof MODELING[keyof typeof MODELING], yomi: number, online: MessageKey): Project {
  return {
    id,
    title: message(`projects.${id}.title`),
    priceTag: message('modeling.price', { cost: numberValue(yomi) }),
    description: message(`projects.${id}.description`),
    trigger: s => modelingProject(s) === id,
    cost: s => modelingProject(s) === id && s.yomi >= yomi,
    effect: s => {
      s.yomi -= yomi;
      s.projectFlags[id] = 1;
      displayMessage(s, message(online));
    },
  };
}

export const modelingProjects = [
  upgrade(MODELING.book, 10_000, 'modeling.bookOnline'),
  upgrade(MODELING.parallel, 50_000, 'modeling.parallelOnline'),
];
