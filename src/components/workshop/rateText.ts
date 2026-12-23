import { TICK_MS } from '../../game/engine';
import { localizedNumber, localizedScientific, tr } from '../../i18n';

export function rateText(perTick: number): string {
  const rate = perTick * (1000 / TICK_MS);
  const decimals = Math.round(rate * 100) % 10 === 0 ? 1 : 2;
  return tr('manufacturingPanel.perSecond', { rate: rate >= 1e12 ? localizedScientific(rate) : localizedNumber(rate, decimals) });
}
