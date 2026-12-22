import { memo } from 'react';
import type { Stock } from '../../game/state';
import { localizedNumber, localizedShort, tr } from '../../i18n';
import { numberValue } from '../../i18n/message';
import { useLocale } from '../../i18n/react';

function PriceTrace({ history }: { history: readonly number[] }) {
  const low = Math.min(...history);
  const high = Math.max(...history);
  const y = (price: number) => low === high ? 9 : 15 - (price - low) / (high - low) * 12;
  const last = history.length - 1;
  const points = last <= 0 ? '3,9 89,9' : history.map((price, i) =>
    `${(3 + i / last * 86).toFixed(1)},${y(price).toFixed(1)}`).join(' ');

  return <svg className="stock-trace" viewBox="0 0 92 18" preserveAspectRatio="none" aria-hidden="true">
    <path d="M3 9H89" stroke="var(--border2)" strokeDasharray="2 3" />
    <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    <circle cx="89" cy={last < 0 ? 9 : y(history[last])} r="2.4" fill="currentColor" />
  </svg>;
}

function dollars(value: number, limit: number) {
  const exact = localizedNumber(value, 2);
  if (exact.length <= limit) return '$' + exact;
  const whole = localizedNumber(value);
  return '$' + (Number.isInteger(value) && whole.length <= limit ? whole : localizedShort(value));
}

export function Profit({ value, compact = false }: { value: number; compact?: boolean }) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const color = value > 0 ? 'stock-up' : value < 0 ? 'stock-down' : 'dim';
  const amount = compact ? dollars(Math.abs(value), 10) : '$' + localizedNumber(Math.abs(value), 2);
  return <span className={color}>{sign}{amount}</span>;
}

function Holding({ stock }: { stock: Stock }) {
  const { price, prevPrice, amount, profit, val } = stock;
  const direction = price > prevPrice ? 'up' : price < prevPrice ? 'down' : 'flat';
  const quote = tr(`investmentPanel.${direction}`, {
    price: numberValue(price, 2), previous: numberValue(prevPrice, 2),
  });
  const position = tr('investmentPanel.position', {
    value: '$' + localizedNumber(val, 2), profit: (profit < 0 ? '−$' : '$') + localizedNumber(Math.abs(profit), 2),
  });
  return <tr>
    <th scope="row">
      <strong>{stock.symbol}</strong>
      <span className="dim">{tr('investmentPanel.shares', { count: numberValue(amount) })}</span>
    </th>
    <td className={`stock-${direction}`} aria-label={quote} title={quote}>
      <span aria-hidden="true">{direction === 'up' ? '▲' : direction === 'down' ? '▼' : '='} </span>
      {dollars(price, 7)}
      <PriceTrace history={stock.priceHistory} />
    </td>
    <td aria-label={position} title={position}>
      <span>{dollars(val, 11)}</span>
      <Profit value={profit} compact />
    </td>
  </tr>;
}

export const HoldingsTable = memo(function HoldingsTable({ stocks }: { stocks: readonly Stock[] }) {
  useLocale();
  if (!stocks.length) return null;
  return <table className="stock-table" aria-label={tr('investmentPanel.holdings')}>
    <thead>
      <tr>
        <th scope="col">{tr('investmentPanel.holding')}</th>
        <th scope="col">{tr('investmentPanel.price')}</th>
        <th scope="col">{tr('investmentPanel.valueProfit')}</th>
      </tr>
    </thead>
    <tbody>
      {/* Lots are stateless, ordered by purchase. Tickers can repeat. */}
      {stocks.map((stock, index) => <Holding key={index} stock={stock} />)}
    </tbody>
  </table>;
});
