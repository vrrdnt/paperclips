import { TICK_MS } from '../../game/engine';
import { autoClipperOutput, megaClipperOutput } from '../../game/production';
import type { GameState } from '../../game/state';

type Input = Pick<GameState, 'clips' | 'wire' | 'wireSupply' | 'wireBuyerFlag' | 'wireBuyerStatus' |
  'clipmakerLevel' | 'clipperBoost' | 'megaClipperFlag' | 'megaClipperLevel' | 'megaClipperBoost' |
  'projectFlags' | 'activeArtifacts'>;

export type View = 'whole' | 'wire' | 'drive' | 'press' | 'belt';
export type Buyer = 'absent' | 'on' | 'off';

function driveStage(boost: number, optimized: number) {
  return boost >= optimized ? 3 : boost >= 1.75 ? 2 : boost >= 1.25 ? 1 : 0;
}

// Use actual output as the clock. A fast factory needs a reduction gear so
// hundreds of clips between frames don't freeze or reverse the drive.
function clipsPerTurn(s: Input) {
  if (!s.clipmakerLevel && !s.megaClipperLevel) return 36;
  const perSecond = (autoClipperOutput(s) + megaClipperOutput(s)) * (1000 / TICK_MS);
  // A legacy boost outside the normal range must still produce a stable
  // ratio. A NaN pitch would request another shift on every render.
  if (!(perSecond > 0) || !Number.isFinite(perSecond)) return 36;
  // Each doubling still visibly speeds up the press. Limit the fastest
  // motor to half a turn per second at the game's display refresh rate.
  const degreesPerSecond = Math.min(180, 20 + 15 * Math.log2(1 + perSecond));
  return Math.min(Number.MAX_VALUE, Math.max(6, perSecond * (360 / degreesPerSecond)));
}

export interface Gear { pitch: number; origin: number; angle: number }
export interface InspectionRequest { gear: Gear; initialView: View }

function shaftAngle(clips: number, gear: Gear) {
  const advance = (clips - gear.origin) % gear.pitch;
  const angle = gear.angle + (advance / gear.pitch) * 360;
  return (angle % 360 + 360) % 360;
}

// Shift at the current angle. Changing the ratio must never turn a stalled
// machine or reinterpret all the clips made before an upgrade.
export function gearFor(s: Input, last?: Gear): Gear {
  const pitch = clipsPerTurn(s);
  if (!last) return { pitch, origin: 0, angle: 0 };
  if (pitch === last.pitch) return last;
  return { pitch, origin: s.clips, angle: shaftAngle(s.clips, last) };
}

export function reelFill(s: Pick<Input, 'wire' | 'wireSupply'>) {
  return s.wire >= 1 ? Math.min(1, s.wire / Math.max(1, s.wireSupply)) : 0;
}

/** Only the hardware and its current pose cross the memoized drawing boundary. */
export function machine(s: Input, reduced: boolean, gear = gearFor(s)) {
  const flags = s.projectFlags;
  // Hadwiger adds five to the drive boost independently of projects 1, 4, 5.
  const diagrams = !!flags[16] || s.clipperBoost >= 6;
  // Large spools open up later projects out of order. Count just the two
  // extrusion upgrades, so each can still expand a quantum or lattice reel.
  const extrusion = Number(!!flags[7]) + Number(!!flags[8]);
  const buyer: Buyer = !s.wireBuyerFlag ? 'absent' : s.wireBuyerStatus === 1 ? 'on' : 'off';
  const supplied = s.wire >= 1;
  const stock = reelFill(s) * 20;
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
    turns: Math.ceil(stock),
    // The last layer unwinds horizontally. Keep the cut end inside the
    // feed roller until the last usable length enters the die.
    remaining: supplied ? Math.min(100, Math.max(1.5, Math.round(stock * 1000) / 10)) : 0,
    clips: Math.min(s.megaClipperLevel > 0 ? 6 : 3, Math.floor(s.clips)),
    angle: reduced ? 0 : Math.floor(shaftAngle(s.clips, gear)),
  };
}
