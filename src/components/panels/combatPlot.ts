import type { Battle, Ship } from '../../game/state';
import { BATTLE_W as W, BATTLE_H as H } from '../../game/systems/combat';

export const SCALE = 2;
// Leave room for the last sparks beyond every edge. putImageData clips
// this margin, so a ship on the right cannot wrap onto the next row.
const PAD = 11 * SCALE;
const stride = W * SCALE + PAD * 2;

interface Stamp { offsets: Int32Array; colors: Uint32Array }

// Production CSS can shorten #rrggbb to #rgb. Expand it before packing
// four bytes in canvas order, independently of the CPU's byte order.
function rgba(hex: string, opacity = 1) {
  const digits = hex.slice(1);
  const rgb = parseInt(digits.length === 3 ? digits.replace(/./g, c => c + c) : digits, 16);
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
  // Keep the fixed + and diamond transponders legible while the surrounding
  // hull turns with the ship. Cache headings once, outside the paint loop.
  const headings = 16;
  function squadron(friendly: boolean, size: number) {
    const color = ink(friendly ? 'escort' : 'raider');
    const hull = rgba(color);
    const wake = rgba(color, .49);
    const tail = rgba(color, .23);
    return Array.from({ length: headings }, (_, index) => {
      const angle = index * 2 * Math.PI / headings;
      const cos = Math.cos(angle) / size, sin = Math.sin(angle) / size;
      return stamp(10, (x, y) => {
        const shorter = Math.min(Math.abs(x), Math.abs(y));
        const longer = Math.max(Math.abs(x), Math.abs(y));
        if (friendly && longer < 2) return shorter < .5 ? probe : backing;
        if (!friendly && shorter + longer <= 3) return shorter + longer <= 2 ? drifter : rim;
        const forward = x * cos + y * sin;
        const side = Math.abs(y * cos - x * sin);
        if (friendly) {
          // Broad panel wings, nose and twin exhausts.
          if (forward > -1.8 && forward < 1.2 && side < 5.4) return side < 3.1 ? probe : hull;
          if (side < 3.1 && forward > -4 && forward + side * 1.4 < 5.9) return hull;
          if (Math.abs(side - 1.7) < .65 && forward < -4 && forward > -9) return forward > -6 ? probe : tail;
        } else {
          // Drifters have swept, forked tails instead of square arrays.
          const ridge = forward + side * 1.52;
          if (forward > -5.3 && ridge < 6 && ridge > 1.6) return ridge > 4.5 ? hull : wake;
          if (forward > -5 && forward < 4 && side < 2.6) return hull;
          if (forward < -5 && forward > -9 && side < .86) return forward > -7 ? wake : tail;
        }
        return 0;
      });
    });
  }
  const probes = squadron(true, 1), drifters = squadron(false, 1);
  const smallProbes = squadron(true, .71), smallDrifters = squadron(false, .71);
  const flash = ink('explosion');
  const bursts = Array.from({ length: 10 }, (_, i) => sparks(i, flash));
  const image = ctx.createImageData(stride, H * SCALE + PAD * 2);
  const pixels = new Uint32Array(image.data.buffer);

  function mark(ship: Ship, fleet: Stamp[]) {
    const angle = ship.vx || ship.vy ? Math.atan2(ship.vy, ship.vx) : ship.side === 'probe' ? 0 : Math.PI;
    const heading = (Math.round(angle * headings / (2 * Math.PI)) + headings) % headings;
    const symbol = ship.alive ? fleet[heading] : bursts[Math.max(0, Math.floor(ship.framesDead))];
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
      const dense = drifterShips.length + probeShips.length > 150;
      const cross = dense ? smallProbes : probes;
      const diamond = dense ? smallDrifters : drifters;
      for (let i = 0; i < Math.max(drifterShips.length, probeShips.length); i++) {
        if (drifterShips[i]) mark(drifterShips[i], diamond);
        if (probeShips[i]) mark(probeShips[i], cross);
      }
    }
    ctx.putImageData(image, -PAD, -PAD);
    ctx.fillRect(0, 0, W, H);
  };
}
