import { expect, test, type Page } from '@playwright/test';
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
