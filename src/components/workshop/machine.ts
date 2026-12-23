import { TICK_MS } from '../../game/engine';
import { autoClipperOutput, megaClipperOutput } from '../../game/production';
import type { GameState } from '../../game/state';

type Input = Pick<GameState, 'clips' | 'wire' | 'wireSupply' | 'wireBuyerFlag' | 'wireBuyerStatus' |
  'clipmakerLevel' | 'clipperBoost' | 'megaClipperFlag' | 'megaClipperLevel' | 'megaClipperBoost' |
  'projectFlags' | 'activeArtifacts'>;

export type Buyer = 'absent' | 'on' | 'off';

function driveStage(boost: number, optimized: number) {
  return boost >= optimized ? 3 : boost >= 1.75 ? 2 : boost >= 1.25 ? 1 : 0;
}

// Use actual output as the clock. A fast factory needs a reduction gear so
// hundreds of clips between frames don't freeze or reverse the drive.
function shaftAngle(s: Input, reduced: boolean) {
  if (reduced) return 0;
  if (!s.clipmakerLevel && !s.megaClipperLevel) return (Math.floor(s.clips) % 36) * 10;
  const perSecond = (autoClipperOutput(s) + megaClipperOutput(s)) * (1000 / TICK_MS);
  // Each doubling still visibly speeds up the press. Limit the fastest
  // motor to half a turn per second at the game's display refresh rate.
  const degreesPerSecond = Math.min(180, 20 + 15 * Math.log2(1 + perSecond));
  const clipsPerTurn = Math.max(6, perSecond * (360 / degreesPerSecond));
  return Math.floor(360 * ((s.clips % clipsPerTurn) / clipsPerTurn));
}

/** Only the hardware and its current pose cross the memoized drawing boundary. */
export function machine(s: Input, reduced: boolean) {
  const flags = s.projectFlags;
  // Hadwiger adds five to the drive boost independently of projects 1, 4, 5.
  // Quantum foam can also be bought before the earlier extrusion upgrades.
  const diagrams = !!flags[16] || s.clipperBoost >= 6;
  // Large spools open up later projects out of order. Count just the two
  // extrusion upgrades, so each can still expand a quantum or lattice reel.
  const extrusion = Number(!!flags[7]) + Number(!!flags[8]);
  const buyer: Buyer = !s.wireBuyerFlag ? 'absent' : s.wireBuyerStatus === 1 ? 'on' : 'off';
  const supplied = s.wire >= 1;
  return {
    auto: s.clipmakerLevel,
    mega: s.megaClipperLevel,
    autoStage: driveStage(s.clipperBoost - (diagrams ? 5 : 0), 2.5),
    megaStage: driveStage(s.megaClipperBoost, 2.75),
    mounting: !!s.megaClipperFlag || s.megaClipperLevel > 0,
    diagrams, buyer, supplied,
    extrusion,
    lattice: !!flags[9],
    annealed: !!flags[10],
    quantum: !!flags[1001],
    turns: supplied ? Math.ceil(20 * Math.min(1, s.wire / Math.max(1, s.wireSupply))) : 0,
    clips: Math.min(s.megaClipperLevel > 0 ? 6 : 3, Math.floor(s.clips)),
    angle: shaftAngle(s, reduced),
  };
}
