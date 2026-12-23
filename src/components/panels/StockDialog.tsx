import { memo, useState } from 'react';
import { MapPin } from 'lucide-react';
import type { Stock } from '../../game/state';
import { localizedNumber, tr } from '../../i18n';
import { numberValue } from '../../i18n/message';
import { useLocale } from '../../i18n/react';
import { holdingId } from '../../store/snapshot';
import { Btn } from '../ui/Btn';
import { Dialog } from '../ui/Dialog';
import { priceTrace } from '../ui/priceTrace';
import { Profit } from './HoldingsTable';
import { companyFor } from './company';
import { ProductDrawing } from './ProductDrawing';

const plot = { left: 6, right: 314, top: 8, bottom: 78 };

function money(value: number) {
  return '$' + localizedNumber(value, 2);
}

function Quotes({ stock, sold }: { stock: Stock; sold: boolean }) {
  const { price, prevPrice, priceHistory } = stock;
  const history = priceHistory.length ? priceHistory : [price];
  const trace = priceTrace(history, plot);
  const change = price - prevPrice;
  return <div className="stock-quotes">
    <div className="stock-quote-head">
      <div>{tr('company.price')}<strong>{money(price)}</strong></div>
      <div>{tr('company.previous', { price: money(prevPrice) })}<Profit value={change} /></div>
    </div>
    {trace && <>
      <div className="stock-plot">
        {history.length === 1 ? <p>{tr(sold ? 'company.single' : 'company.waiting')}</p> : (
          <svg viewBox="0 0 320 86" preserveAspectRatio="none" aria-hidden="true">
            <path d="M6 8H314M6 43H314M6 78H314M83 8V78M160 8V78M237 8V78"
              fill="none" stroke="var(--border)" strokeDasharray="3 3" />
            <polygon points={`6,82 ${trace.points} 314,82`} fill="currentColor" opacity=".09" />
            <polyline points={trace.points} stroke="currentColor" strokeWidth="2" fill="none"
              strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <circle cx="314" cy={trace.endY} r="3.5" fill="currentColor" />
          </svg>
        )}
      </div>
      <div className="stock-quote-key">
        <span>{tr('company.quotes', { count: numberValue(history.length) })}</span>
        {history.length > 1 && <span>{trace.flat ? tr('company.flat') :
          tr('company.range', { low: money(trace.low), high: money(trace.high) })}</span>}
      </div>
    </>}
  </div>;
}

interface Props {
  selected: Stock;
  stocks: readonly Stock[];
  onClose: () => void;
}

export const StockDialog = memo(function StockDialog({ selected, stocks, onClose }: Props) {
  useLocale();
  // A sale can remove the row while the player is reading. Keep the last
  // displayed figures until they close, even if the ticker is bought again.
  const [last, remember] = useState(selected);
  const id = holdingId(selected);
  const current = stocks.find(stock => holdingId(stock) === id);
  if (current && current !== last) remember(current);
  const stock = current ?? last;
  const symbol = selected.symbol.trim() || tr('company.unknown');
  const company = companyFor(selected.symbol);
  const title = tr('company.profile', { name: company.name, symbol });

  return <Dialog title={title} className="stock-dialog" onClose={onClose}>
    <div className="dialog-heading">
      <div>
        <div className="stock-address">
          <bdi>{symbol}</bdi>
          <span><MapPin size={14} aria-hidden="true" /> {company.town}</span>
        </div>
        <h2>{company.name}</h2>
      </div>
      <Btn className="dialog-close" onClick={onClose}>{tr('console.close')}</Btn>
    </div>
    <div className="stock-interior" tabIndex={0} role="region" aria-label={company.name}>
      <div className="stock-overview">
        <ProductDrawing product={company.product} />
        <p>{company.description}</p>
      </div>
      <div className="stock-figures">
        <p role="status">{!current && tr('company.sold')}</p>
        <Quotes stock={stock} sold={!current} />
        <dl className="stock-position">
          <div><dt>{tr('company.position')}</dt><dd>{localizedNumber(stock.amount)}</dd></div>
          <div><dt>{tr('company.value')}</dt><dd>{money(stock.val)}</dd></div>
          <div><dt>{tr('company.profit')}</dt><dd><Profit value={stock.profit} /></dd></div>
        </dl>
      </div>
    </div>
  </Dialog>;
});
