import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Aperture,
  Binary,
  BookOpen,
  Boxes,
  Brain,
  Cable,
  Cpu,
  Crosshair,
  DraftingCompass,
  Factory,
  Gauge,
  Gem,
  HandCoins,
  MapPinned,
  Network,
  Orbit,
  Pyramid,
  Repeat,
  Route,
  ScanLine,
  Shell,
  Shield,
  Sparkles,
  SquareStack,
  Sun,
  Swords,
  ThermometerSun,
  TrendingUp,
  Trophy,
  Waves,
  Zap,
} from 'lucide-react';
import { A, type ArtifactId } from '../../game/artifacts';
import { useGraphics } from '../../browser/display';
import { ArtifactArt } from './ArtifactArt';

const ARTIFACT_ICONS: Record<ArtifactId, LucideIcon> = {
  [A.MARKOVS_BLANKET]: Shield,
  [A.SIERPINSKIS_COMPASS]: DraftingCompass,
  [A.KOLMOGOROVS_BOUNDARY]: ScanLine,
  [A.MARTINGALES_DEMON]: HandCoins,
  [A.MUNGERS_REGRET]: Repeat,
  [A.RECURSIVE_ARTHUR_MERLIN]: Binary,
  [A.ZERO_DETERMINANT_LATTICE]: Network,
  [A.TRUE_LEXICON]: BookOpen,
  [A.MICROSTATE_LOOP_CALIBRATOR]: Gauge,
  [A.POLYPHASE_QUADRATURE_TRANSFORM]: Waves,
  [A.SMART_FACTORY_FORCE_FEEDBACK]: Factory,
  [A.KOLMOGOROVS_INFINITESIMAL]: Cpu,
  [A.SATOSHIS_PYRAMID]: Pyramid,
  [A.HUYGENS_DUTCH_BOOK]: TrendingUp,
  [A.SHANNONS_VOLATILITY_PUMP]: Activity,
  [A.EVERETTS_MIRROR]: Aperture,
  [A.WURTZITE_FANG]: Trophy,
  [A.LONSDALEITE_CLAW]: Swords,
  [A.EXOTHERMIC_DECOMPOSITION]: ThermometerSun,
  [A.FROTH_RECOVERY]: Waves,
  [A.OSCILLONS_ANTI_SUN]: Sun,
  [A.HEX_MEGA_LOYALTY]: Boxes,
  [A.ABANDONED_HYPERBOLIC_SOLITON]: Zap,
  [A.CADASTRAL_MAP]: MapPinned,
  [A.LABYRINTH_THREAD]: Route,
  [A.GRAPHENE_SHELL]: Shell,
  [A.BOLTZMANNS_BRAIN]: Brain,
  [A.UNSTABLE_WIRE_PORTAL]: Cable,
  [A.BANACH_TARSKI_CATALYST]: SquareStack,
  [A.SUPERLUMINOUS_SUPERNOVA]: Sparkles,
  [A.BATTLE_BEACON]: Crosshair,
  [A.QUARK_GLUON_HEART]: Orbit,
};

export function ArtifactGlyph({ id, size = 14 }: { id: ArtifactId; size?: number }) {
  if (useGraphics()) return <ArtifactArt id={id} size={size} />;
  const Icon = ARTIFACT_ICONS[id] ?? Gem;
  return <Icon size={size} strokeWidth={1.8} aria-hidden="true" />;
}
