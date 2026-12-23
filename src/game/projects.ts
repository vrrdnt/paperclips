import type { GameState } from './state';
import { isFinalMapCell } from './artifacts';
import type { Project, ProjectView } from './projectCatalog/types';
import { clearActiveProject, ensureProjectLists } from './projectCatalog/lists';
import { modelingProject, modelingProjects, type ModelingStage } from './projectCatalog/modeling';
import { autonomyProjects } from './projectCatalog/autonomy';
import { BEG_FOR_WIRE, industryProjects, needsWire, type WireBudget } from './projectCatalog/industry';
import { researchProjects } from './projectCatalog/research';
import { expansionProjects } from './projectCatalog/expansion';
import { computingProjects } from './projectCatalog/computing';
import { swarmProjects } from './projectCatalog/swarm';
import { endingsProjects } from './projectCatalog/endings';
import { disassemblyProjects } from './projectCatalog/disassembly';

export type { Project };
export { clearActiveProject };

const coreProjects = [
  ...industryProjects,
  ...researchProjects,
  ...expansionProjects,
  ...computingProjects,
  ...swarmProjects,
  ...endingsProjects,
  ...disassemblyProjects,
];

// Transient triggers need a saved discovery list. Modeling offers follow
// permanent stage milestones, so old runs can see them without a save edit.
const discoveredProjects = [...autonomyProjects, ...coreProjects];
export const ALL_PROJECTS = [...autonomyProjects, ...modelingProjects, ...coreProjects];

type ProjectSelection = WireBudget & Pick<ProjectView,
  'projectFlags' | 'activeProjectIds' | 'hiddenProjectIds' | 'prestigeU' | 'prestigeS'>;

function canRevealProject(s: ProjectSelection, p: Project): boolean {
  // A saved offer is no longer valid after a restock, sale or price drop.
  if (p.id === BEG_FOR_WIRE && !needsWire(s)) return false;
  // Mobile's last square cannot grant permanent ownership of the final
  // artifact via prestige, including saves with already-revealed exits.
  if (isFinalMapCell(s) && [147, 200, 201, 202, 203].includes(p.id)) return false;
  return !s.projectFlags[p.id] && !s.hiddenProjectIds.includes(p.id);
}

export function updateProjects(s: GameState): void {
  ensureProjectLists(s);

  for (const p of discoveredProjects) {
    if (canRevealProject(s, p) && !s.activeProjectIds.includes(p.id) && p.trigger(s)) {
      s.activeProjectIds.push(p.id);
    }
  }

  const seenIds = new Set<number>();
  s.activeProjectIds = s.activeProjectIds.filter(id => {
    if (!PROJECT_BY_ID.has(id) || seenIds.has(id)) return false;
    seenIds.add(id);
    if (id === BEG_FOR_WIRE && !needsWire(s)) return false;
    return !s.projectFlags[id] && !s.hiddenProjectIds.includes(id);
  });
}

export const PROJECT_BY_ID = new Map(ALL_PROJECTS.map(project => [project.id, project]));

/** Selection is read-only; project discovery belongs to the engine. */
export function getActiveProjects(s: ProjectSelection & ModelingStage): Project[] {
  const offer = modelingProject(s);
  return ALL_PROJECTS.filter(p => (p.id === offer || s.activeProjectIds.includes(p.id)) && canRevealProject(s, p));
}

export function purchaseProject(s: GameState, id: number): boolean {
  if (!s.projectsFlag || s.dismantle >= 7 || s.resetFlag === 1) return false;
  const project = PROJECT_BY_ID.get(id);
  if (!project || !canRevealProject(s, project)) return false;
  if (!s.activeProjectIds.includes(id) && !project.trigger(s)) return false;
  if (!project.cost(s)) return false;
  project.effect(s);
  clearActiveProject(s, id);
  updateProjects(s);
  return true;
}
