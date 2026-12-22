import type { LocalizedText } from '../../i18n/message';
import type { GameState } from '../state';

export interface Project {
  id: number;
  title: LocalizedText | ((s: GameState) => LocalizedText);
  priceTag: LocalizedText | ((s: GameState) => LocalizedText);
  description: LocalizedText;
  trigger: (s: GameState) => boolean;
  cost: (s: GameState) => boolean;
  effect: (s: GameState) => void;
}
