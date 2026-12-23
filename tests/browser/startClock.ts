import type { Page } from '@playwright/test';

// The clock runs between install and pauseAt. Start before the desired
// instant so a slow browser cannot overrun it before the game even loads.
export async function startClock(page: Page, time: Date) {
  await page.clock.install({ time: new Date(time.getTime() - 60_000) });
  await page.clock.pauseAt(time);
}
