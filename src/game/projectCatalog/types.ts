import type { LocalizedText } from '../../i18n/message';
import type { GameState } from '../state';

// Costs and labels run on both the engine and the display snapshot. They
// must not require mutable ship data or change the player's run.
export type ProjectView = Readonly<Omit<GameState, 'battles'>>;

export interface Project {
  id: number;
  title: LocalizedText | ((s: ProjectView) => LocalizedText);
  priceTag: LocalizedText | ((s: ProjectView) => LocalizedText);
  description: LocalizedText;
  trigger: (s: GameState) => boolean;
  cost: (s: ProjectView) => boolean;
  effect: (s: GameState) => void;
}
