import { memo } from 'react';
import { ChevronRight } from 'lucide-react';
import type { Stock } from '../../game/state';
import { holdingId } from '../../store/snapshot';
import { localizedNumber, localizedShort, tr } from '../../i18n';
import { numberValue } from '../../i18n/message';
import { useLocale } from '../../i18n/react';
import { priceTrace } from '../ui/priceTrace';

const plot = { left: 3, right: 89, top: 3, bottom: 15 };

function PriceTrace({ history }: { history: readonly number[] }) {
  const trace = priceTrace(history, plot);
  if (!trace) return null;
  return <svg className="stock-trace" viewBox="0 0 92 18" preserveAspectRatio="none" aria-hidden="true">
    <path d="M3 9H89" stroke="var(--border2)" strokeDasharray="2 3" />
    <polyline points={trace.points} fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    <circle cx="89" cy={trace.endY} r="2.4" fill="currentColor" />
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

type Inspect = (stock: Stock) => void;

function Holding({ stock, onInspect }: { stock: Stock; onInspect: Inspect }) {
  const { price, prevPrice, amount, profit, val } = stock;
  const symbol = stock.symbol.trim() || tr('company.unknown');
  const shares = tr('investmentPanel.shares', { count: numberValue(amount) });
  const direction = price > prevPrice ? 'up' : price < prevPrice ? 'down' : 'flat';
  const quote = tr(`investmentPanel.${direction}`, {
    price: numberValue(price, 2), previous: numberValue(prevPrice, 2),
  });
  const position = tr('investmentPanel.position', {
    value: '$' + localizedNumber(val, 2), profit: (profit < 0 ? '−$' : '$') + localizedNumber(Math.abs(profit), 2),
  });
  return <tr>
    <th scope="row">
      <button type="button" className="stock-open" aria-haspopup="dialog" data-focus-fallback="investment-risk"
        aria-label={tr('company.inspect', { symbol, shares })} onClick={event => {
          event.currentTarget.focus({ preventScroll: true });
          onInspect(stock);
        }}>
        <strong><bdi>{symbol}</bdi><ChevronRight size={13} aria-hidden="true" /></strong>
        <span className="dim">{shares}</span>
      </button>
    </th>
    <td className={`stock-${direction}`} aria-label={quote} title={quote}>
      <span aria-hidden="true">{direction === 'up' ? '▲' : direction === 'down' ? '▼' : '='} </span>
      {dollars(price, 7)}
      <PriceTrace history={stock.priceHistory.length ? stock.priceHistory : [price]} />
    </td>
    <td aria-label={position} title={position}>
      <span>{dollars(val, 11)}</span>
      <Profit value={profit} compact />
    </td>
  </tr>;
}

export const HoldingsTable = memo(function HoldingsTable({ stocks, onInspect }: { stocks: readonly Stock[]; onInspect: Inspect }) {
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
      {stocks.map(stock => <Holding key={holdingId(stock)} stock={stock} onInspect={onInspect} />)}
    </tbody>
  </table>;
});
