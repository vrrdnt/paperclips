import type { GameState } from '../state';

export function ensureProjectLists(s: GameState): void {
  if (!Array.isArray(s.activeProjectIds)) s.activeProjectIds = [];
  if (!Array.isArray(s.hiddenProjectIds)) s.hiddenProjectIds = [];
}

export function clearActiveProject(s: GameState, projectId: number): void {
  ensureProjectLists(s);
  s.activeProjectIds = s.activeProjectIds.filter(id => id !== projectId);
}
