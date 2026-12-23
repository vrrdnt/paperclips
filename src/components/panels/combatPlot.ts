import type { Battle, Ship } from '../../game/state';
import { BATTLE_W as W, BATTLE_H as H } from '../../game/systems/combat';

export const SCALE = 2;
// Leave room for the last sparks beyond every edge. putImageData clips
// this margin, so a ship on the right cannot wrap onto the next row.
const PAD = 11 * SCALE;
const stride = W * SCALE + PAD * 2;

interface Stamp { offsets: Int32Array; colors: Uint32Array }

// The theme's opaque contact inks are #rrggbb. Pack four bytes in canvas
// order without assuming that the CPU stores integers little-endian.
function rgba(hex: string, opacity = 1) {
  const rgb = parseInt(hex.slice(1), 16);
  const bytes = Uint8Array.of(rgb >> 16, rgb >> 8, rgb, Math.round(255 * opacity));
  return new Uint32Array(bytes.buffer)[0];
}

// Sample each shape once at the centers of the backing pixels. Only its
// nontransparent pixels are copied as ships move, in simulation order.
function stamp(radius: number, sample: (x: number, y: number) => number): Stamp {
  const offsets = [], colors = [];
  const half = radius * SCALE;
  for (let y = -half; y < half; y++) {
    for (let x = -half; x < half; x++) {
      const color = sample((x + .5) / SCALE, (y + .5) / SCALE);
      if (!color) continue;
      offsets.push(y * stride + x);
      colors.push(color);
    }
  }
  return { offsets: Int32Array.from(offsets), colors: Uint32Array.from(colors) };
}

function sparks(age: number, ink: string) {
  const color = rgba(ink, 1 - age * .08);
  const radius = 2.8 + age * .78;
  const rays = Array.from({ length: 6 }, (_, i) => {
    const angle = Math.PI * i / 3 + .45;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
  return stamp(11, (x, y) => {
    if (age < 2 && Math.abs(x) + Math.abs(y) < 3 - age) return color;
    for (const ray of rays) {
      if ((ray.x - x) ** 2 + (ray.y - y) ** 2 <= .75 ** 2) return color;
    }
    return 0;
  });
}

export function createPlot(ctx: CanvasRenderingContext2D) {
  const style = getComputedStyle(document.documentElement);
  const ink = (name: string) => style.getPropertyValue('--' + name).trim();
  const background = ink('combat-bg');
  const backing = rgba(background);
  const probe = rgba(ink('probe'));
  const drifter = rgba(ink('drifter'));
  const rim = rgba(ink('drifter-backing'));
  const cross = stamp(2.5, (x, y) => {
    const shorter = Math.min(Math.abs(x), Math.abs(y));
    const longer = Math.max(Math.abs(x), Math.abs(y));
    if (shorter < .5 && longer < 2) return probe;
    return shorter < 1 ? backing : 0;
  });
  const diamond = stamp(3, (x, y) => {
    const distance = Math.abs(x) + Math.abs(y);
    return distance <= 2 ? drifter : distance <= 3 ? rim : 0;
  });
  const flash = ink('explosion');
  const bursts = Array.from({ length: 10 }, (_, i) => sparks(i, flash));
  const image = ctx.createImageData(stride, H * SCALE + PAD * 2);
  const pixels = new Uint32Array(image.data.buffer);

  function mark(ship: Ship, live: Stamp) {
    const symbol = ship.alive ? live : bursts[Math.max(0, Math.floor(ship.framesDead))];
    if (!symbol) return;
    const x = Math.round(ship.x * SCALE), y = Math.round(ship.y * SCALE);
    if (x < 0 || x > W * SCALE || y < 0 || y > H * SCALE) return;
    const center = (y + PAD) * stride + x + PAD;
    const { offsets, colors } = symbol;
    for (let i = 0; i < offsets.length; i++) pixels[center + offsets[i]] = colors[i];
  }

  // One transfer for up to 400 moving contacts. putImageData replaces
  // the whole transparent layer, then the backing shows through the sparks.
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = background;
  return (battle?: Battle) => {
    pixels.fill(0);
    if (battle) {
      const { drifterShips, probeShips } = battle;
      for (let i = 0; i < Math.max(drifterShips.length, probeShips.length); i++) {
        if (drifterShips[i]) mark(drifterShips[i], diamond);
        if (probeShips[i]) mark(probeShips[i], cross);
      }
    }
    ctx.putImageData(image, -PAD, -PAD);
    ctx.fillRect(0, 0, W, H);
  };
}
