import { expect, test, type Page } from '@playwright/test';
import { gearFor } from '../../src/components/workshop/machine';
import { makeInitialState } from '../../src/game/state';
import { openPausedWorkshop } from './openPausedWorkshop';

async function make(page: Page, amount: number) {
  await page.evaluate(async amount => {
    const path = '/src/game/runtime.ts', actions = '/src/game/actions.ts';
    const { game } = await import(path);
    game.act((await import(actions)).clipClick, amount);
  }, amount);
}

test('the final strand unwinds from the bottom coil and passes around the guide into the press', async ({ page }) => {
  await openPausedWorkshop(page);
  const strand = page.locator('.workshop-wire');
  const read = () => strand.evaluate(group => {
    const wire = group.querySelector('path')!;
    const total = wire.getTotalLength();
    const fraction = parseFloat(group.getAttribute('stroke-dasharray')!) / wire.pathLength.baseVal;
    const end = wire.getPointAtLength(total * fraction);
    const points = Array.from({ length: 160 }, (_, n) => wire.getPointAtLength(n));
    const near = (x: number, y: number) => points.some(p => Math.hypot(p.x - x, p.y - y) < 1);
    return { total, x: end.x, y: end.y, length: fraction * total,
      atBottom: near(178, 195), onRoller: near(253, 219.5) };
  });
  expect(await read()).toMatchObject({ atBottom: true, onRoller: true });
  await make(page, 950);
  const last = await read();
  expect(last).toMatchObject({ atBottom: true, onRoller: true });
  expect(last.total).toBeGreaterThan(1000);
  await make(page, 45);
  const lip = await read();
  expect(lip.length).toBeCloseTo(last.total / 10, 1);
  // The strand still follows the lower left quarter of the bottom ellipse.
  expect(lip.x).toBeLessThan(178);
  expect(lip.y).toBeGreaterThan(167);
  expect(((lip.x - 178) / 61) ** 2 + ((lip.y - 167) / 28) ** 2).toBeCloseTo(1, 2);
  await make(page, 3);
  const roller = await read();
  expect(roller.x).toBeGreaterThan(220);
  expect(roller.y).toBeGreaterThan(205);
  await make(page, 1);
  const end = await read();
  expect(end.x).toBeGreaterThan(roller.x);
  expect(end.length).toBeLessThan(roller.length);
  await make(page, 1);
  await expect(strand).toHaveCount(0);
  await expect(page.locator('.workshop-winding')).toHaveCount(0);
  await page.getByRole('button', { name: /^Buy wire / }).click();
  expect(await read()).toMatchObject({ atBottom: true, onRoller: true });
  await expect(page.locator('.workshop-winding > ellipse[rx="61"]')).toHaveCount(20);
});

test('the fourth stroke tips a raised clip off the lip and it falls after production stops', async ({ page }) => {
  await openPausedWorkshop(page, { clips: 3, wire: 1 });
  const departing = page.locator('.workshop-drop .finished-clip');
  const belt = page.locator('.workshop-belt .finished-clip');
  await expect(belt).toHaveCount(3);
  const button = page.getByRole('button', { name: 'Make Paperclip', exact: true });
  await button.click();
  await expect(button).toBeDisabled();
  await page.clock.runFor(112);
  await expect(departing).toHaveCount(0);
  await page.clock.runFor(64);
  await expect(departing).toBeVisible();
  const atLip = (await departing.boundingBox())!;
  const shape = await departing.locator('path').first().getAttribute('d');
  await page.clock.runFor(160);
  const midway = (await departing.boundingBox())!;
  await expect(departing.locator('path').first()).not.toHaveAttribute('d', shape!);
  await page.clock.runFor(160);
  const below = (await departing.boundingBox())!;
  expect(midway.x).toBeGreaterThan(atLip.x);
  expect(midway.y).toBeGreaterThan(atLip.y);
  expect(below.y - midway.y).toBeGreaterThan(midway.y - atLip.y);
  await page.clock.runFor(900);
  await expect(departing).toHaveCount(0);
  await expect(belt).toHaveCount(3);
  await expect(page.locator('.header-clip-number')).toHaveText('4');
});

test('slow clips clear a tall tablet drawing before disappearing', async ({ page }) => {
  // Leave room for a non-overlay scrollbar beside the two columns.
  await page.setViewportSize({ width: 800, height: 1180 });
  await page.addInitScript(() => localStorage.setItem('paperclips.density', 'comfortable'));
  await openPausedWorkshop(page, { clips: 36, autoClipperFlag: 1, clipmakerLevel: 1 });
  const panel = page.locator('.workshop');
  const frame = (await panel.boundingBox())!;
  expect(frame.height).toBeGreaterThan(800);
  const falling = panel.locator('.workshop-drop');
  // Move a clip close to the edge. A single 100 ms sample from one
  // AutoClipper takes it over the lip with little forward momentum.
  await make(page, 1.2);
  await page.clock.runFor(240);
  await expect(falling).toHaveCount(0);
  await make(page, .1);
  await page.clock.runFor(176);
  await expect(falling).toHaveCount(1);
  const start = (await falling.boundingBox())!;
  await page.clock.runFor(944);
  await expect(falling).toHaveCount(1);
  await expect.poll(async () => (await falling.boundingBox())?.y ?? 0).toBeGreaterThan(start.y + 200);
  const later = (await falling.boundingBox())!;
  expect(later.y + later.height).toBeLessThan(frame.y + frame.height);
  expect(later.x + later.width).toBeLessThan(frame.x + frame.width);
  await page.clock.runFor(640);
  await expect(falling).toHaveCount(0);
});

test('a close-up stops drawing clips outside the frame and follows the next camera', async ({ page }) => {
  await openPausedWorkshop(page, { clips: 3 });
  await page.locator('.workshop').click();
  const dialog = page.locator('.machine-dialog');
  const belt = dialog.locator('.workshop-belt > g');
  const drop = dialog.locator('.workshop-drop');
  await dialog.getByRole('button', { name: 'Press', exact: true }).click();
  const original = await belt.getAttribute('transform');
  await make(page, 1);
  await page.clock.runFor(224);
  await expect(belt).not.toHaveAttribute('transform', original!);
  await expect(drop).toHaveCount(0);
  await page.clock.runFor(128);
  await dialog.getByRole('button', { name: 'Belt', exact: true }).click();
  await make(page, 1);
  await page.clock.runFor(224);
  await expect(drop).toHaveCount(1);
});

test('a saved MegaClipper feeds one strand through opposite rolls and stamps both lanes on the belt clock', async ({ page }) => {
  await openPausedWorkshop(page, { clips: 6, megaClipperLevel: 1, wire: 180 });
  const shop = page.locator('.workshop');
  await expect(shop.locator('.workshop-ram')).toHaveCount(2);
  await expect(shop.locator('.workshop-single')).toHaveCount(0);
  const strand = shop.locator('.workshop-wire');
  const wire = await strand.locator('path').first().evaluate(path => {
    const line = path as SVGPathElement;
    const rolls = document.querySelectorAll<SVGGElement>('.workshop-rollers > g');
    const point = (roll: SVGGElement) => new DOMPoint().matrixTransform(roll.getCTM()!);
    const [a, b] = [point(rolls[0]), point(rolls[1])];
    const center = new DOMPoint((a.x + b.x) / 2, (a.y + b.y) / 2).matrixTransform(line.getCTM()!.inverse());
    const points = Array.from({ length: 230 }, (_, i) => line.getPointAtLength(i));
    return { contact: points.some(p => Math.hypot(p.x - center.x, p.y - center.y) < 1),
      guide: points.some(p => Math.hypot(p.x - 253, p.y - 219.5) < 1),
      reel: points.some(p => Math.hypot(p.x - 178, p.y - 195) < 1) };
  });
  expect(wire).toEqual({ contact: true, guide: true, reel: true });
  const pose = () => shop.evaluate(el => {
    const rolls = Array.from(el.querySelectorAll('.workshop-rollers > g'), roll =>
      Number(roll.getAttribute('transform')!.match(/rotate\((.+)\)/)![1]));
    return { rolls, ram: el.querySelector('.workshop-die')!.getAttribute('transform'),
      belt: el.querySelector('.workshop-belt > g')!.getAttribute('transform') };
  });
  const start = await pose();
  await make(page, 180);
  await expect(strand).toHaveCount(0);
  await expect(shop.locator('.workshop-winding')).toHaveCount(0);
  await page.clock.runFor(48);
  const mid = await pose();
  await page.clock.runFor(48);
  const next = await pose();
  for (const step of [mid, next]) {
    expect(step.rolls[0]).toBe(-step.rolls[1]);
    expect(step.ram).not.toBe(start.ram);
  }
  expect(next.rolls).not.toEqual(mid.rolls);
  expect(next.ram).not.toBe(mid.ram);
  expect(next.belt).not.toBe(mid.belt);
  await page.clock.runFor(600);
  const idle = await pose();
  await page.clock.runFor(600);
  expect(await pose()).toEqual(idle);
  await page.getByRole('button', { name: /^Buy wire / }).click();
  await expect(strand).toHaveCount(1);
  expect(await pose()).toEqual(idle);
});

test('both punches land flush on their dies and cast a tighter shadow as they descend', async ({ page }) => {
  const state = { ...makeInitialState(17), clipmakerLevel: 85, megaClipperLevel: 34,
    clipperBoost: 7.5, megaClipperBoost: 2.75, wire: 1e6, wireSupply: 1e6 };
  const { pitch } = gearFor(state);
  await openPausedWorkshop(page, { ...state, clips: pitch });
  const pose = () => page.locator('.workshop').evaluate(el => {
    const seats = el.querySelectorAll<SVGRectElement>('.workshop-seat rect');
    const gaps = Array.from(el.querySelectorAll<SVGRectElement>('.workshop-shoe rect'), (shoe, i) => {
      // In the bed's coordinate system the conveyor slopes down by .92.
      // The foot is inset from the front edge, even when fully closed.
      const foot = new DOMPoint(0, shoe.height.baseVal.value).matrixTransform(shoe.getCTM()!)
        .matrixTransform(seats[i].getCTM()!.inverse());
      return { inset: -foot.x, lift: .92 * foot.x - foot.y };
    });
    return { gaps, shadow: Number(el.querySelector('.workshop-contact')!.getAttribute('opacity')) };
  });
  const open = await pose();
  const stroke = Math.ceil(pitch / 8);
  await make(page, stroke);
  await page.clock.runFor(64);
  const halfway = await pose();
  await page.clock.runFor(224);
  const closed = await pose();
  for (const sample of [open, halfway, closed]) {
    expect(sample.gaps).toHaveLength(2);
    for (const { inset } of sample.gaps) expect(inset).toBeCloseTo(4);
  }
  for (const lane of [0, 1]) {
    expect(open.gaps[lane].lift).toBeCloseTo(25);
    expect(halfway.gaps[lane].lift).toBeGreaterThan(9);
    expect(halfway.gaps[lane].lift).toBeLessThan(16);
    expect(closed.gaps[lane].lift).toBeCloseTo(0);
  }
  expect(halfway.shadow).toBeGreaterThan(open.shadow);
  expect(halfway.shadow).toBeLessThan(closed.shadow);
  await make(page, stroke);
  await page.clock.runFor(288);
  expect(await pose()).toEqual(open);
});

test('twin presses discharge two distinct clips and reduced motion clears both immediately', async ({ page }) => {
  await openPausedWorkshop(page, { clips: 6, megaClipperFlag: 1, megaClipperLevel: 1 });
  await make(page, 180);
  await page.clock.runFor(224);
  const drops = page.locator('.workshop-drop .finished-clip');
  await expect(drops).toHaveCount(2);
  const [left, right] = await drops.evaluateAll(nodes => nodes.map(el => el.getBoundingClientRect().x));
  expect(right).toBeGreaterThan(left);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(drops).toHaveCount(0);
  await make(page, 180);
  await page.clock.runFor(224);
  await expect(drops).toHaveCount(0);
  await expect(page.locator('.workshop-belt .finished-clip')).toHaveCount(6);
  await expect(page.locator('.header-clip-number')).toHaveText('366');
});

test('the same pair of clips can be followed from the open press to the belt between views', async ({ page }) => {
  const state = { ...makeInitialState(17), clipmakerLevel: 85, megaClipperLevel: 34,
    clipperBoost: 7.5, megaClipperBoost: 2.75, wireSupply: 1e6, funds: 100 };
  const { pitch } = gearFor(state);
  const at = (angle: number) => Math.ceil(pitch * angle / 360);
  await openPausedWorkshop(page, { ...state, wire: at(77) - at(27), clips: pitch + at(27) });
  const shop = page.locator('.workshop');
  const dialog = page.locator('.machine-dialog');
  const sample = (surface: typeof shop) => surface.evaluate(el => {
    const position = (g: SVGGElement) => {
      const local = el.querySelector<SVGGElement>('.conveyor')!.getCTM()!.inverse().multiply(g.getCTM()!);
      return [local.e, local.f].map(n => Math.round(n * 100) / 100);
    };
    return {
      offset: position(el.querySelector<SVGGElement>('.workshop-belt > g')!)[0],
      clips: Array.from(el.querySelectorAll<SVGGElement>('.workshop-ejector > g'), position),
    };
  });
  await make(page, at(55) - at(27));
  await page.clock.runFor(480);
  const raised = await sample(shop);
  expect(raised.clips).toHaveLength(2);
  expect(raised.clips[1][0] - raised.clips[0][0]).toBeCloseTo(42);
  expect(raised.clips[0][0]).toBeCloseTo(15);
  await shop.click();
  await dialog.getByRole('button', { name: 'Press', exact: true }).click();
  expect(await sample(dialog)).toEqual(raised);
  await make(page, at(77) - at(55));
  await page.clock.runFor(112);
  const moving = await sample(dialog);
  expect(moving.clips).toHaveLength(2);
  await expect(dialog.locator('.workshop-wire')).toHaveCount(0);
  for (const lane of [0, 1]) {
    expect(moving.clips[lane][0]).toBeGreaterThan(raised.clips[lane][0]);
    expect(moving.clips[lane][1]).toBeGreaterThan(raised.clips[lane][1]);
  }
  // The reel is empty. Only the airborne pair should finish moving.
  await page.clock.runFor(208);
  const landed = await sample(dialog);
  expect(landed.offset).toBe(moving.offset);
  expect(landed.clips).toHaveLength(0);
  await expect(dialog.locator('.workshop-belt .finished-clip')).toHaveCount(6);
  await dialog.getByRole('button', { name: 'Wire', exact: true }).click();
  await dialog.getByRole('button', { name: 'Belt', exact: true }).click();
  expect(await sample(dialog)).toEqual(landed);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  expect(await sample(shop)).toEqual(landed);
  await page.getByRole('button', { name: /^Buy wire / }).click();
  expect(await sample(shop)).toEqual(landed);
});
