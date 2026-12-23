import { slope } from '../workshop/clipGeometry';

// Heights are relative to the carrier. The lower flange is the registration
// surface, including while a reel changes size in orbit.
export const yardRig = {
  rim: 12, base: 6, top: -8, lip: 2, axle: 4, full: 10, bottom: 5, pitch: 2, index: 20,
};
export const orbitalRig = {
  rim: 17, base: 10, top: -12, lip: 3, axle: 5.5, full: 14.5, bottom: 10, pitch: 3, index: 180,
};
type Rig = typeof yardRig;
export const socket = 15;

export function reelSize(batch: number) {
  return batch === 1 ? .86 : batch === 2 ? .96 : 1.06;
}

export function windingRadius(rig: Rig, fill: number) {
  return rig.axle + (rig.full - rig.axle) * fill;
}

// Wire is drawn from the bottom turn. The turns above it descend as the
// press consumes them, so neither end of the feed needs to jump.
export function contactHeight(rig: Rig, fill: number, scale = 1) {
  return socket + (rig.bottom + slope * windingRadius(rig, fill) - socket) * scale;
}

export function topPose(rig: Rig, fill: number) {
  return {
    y: rig.base - (rig.base - rig.top) * fill,
    turn: rig.index + 720 * (1 - fill),
  };
}

// Trace the lower quarter-turn as part of the cable itself. The arc
// meets the free strand at its horizontal tangent, as on the AutoClipper.
export function unwind(x: number, y: number, r: number) {
  const ry = r * slope;
  return `M${x - r} ${y - ry}A${r} ${ry} 0 0 0 ${x} ${y}`;
}

export function windOn(x: number, y: number, r: number, fromLeft: boolean) {
  const ry = r * slope;
  return `A${r} ${ry} 0 0 ${fromLeft ? 0 : 1} ${x + (fromLeft ? r : -r)} ${y - ry}`;
}
