import { memo } from 'react';
import { localizedNumber, localizedShort, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { priceTrace } from './priceTrace';

const names = {
  funds: 'businessPanel.funds',
  wireCost: 'businessPanel.wireCost',
  portfolio: 'investmentPanel.portfolio',
} as const;

interface Props {
  data: readonly number[];
  metric: keyof typeof names;
}

const plot = { left: 30, right: 970, top: 45, bottom: 315 };

function dollars(value: number, axis = false, wire = false) {
  const absolute = Math.abs(value);
  const sign = value < 0 ? '−$' : '$';
  if (axis && absolute >= 1e6) return sign + localizedShort(absolute);
  return sign + localizedNumber(absolute, axis && wire && Number.isInteger(absolute) ? 0 : 2);
}

export const Sparkline = memo(function Sparkline({ data, metric }: Props) {
  useLocale();
  const name = tr(names[metric]);
  const wire = metric === 'wireCost';
  const trace = priceTrace(data, plot, wire);
  if (!trace) return <div className="sparkline" role="img" aria-label={tr('chart.unavailable', { name })} />;

  const { low, high, first, latest, points, flat, endY } = trace;
  const trend = wire ? first - latest : latest - first;
  const direction = Math.abs(trend) < 0.005 ? 'flat' : trend > 0 ? 'up' : 'down';
  const count = data.length;
  const description = flat
    ? tr(count === 1 ? 'chart.first' : 'chart.steady', { name, amount: dollars(latest), count })
    : tr('chart.history', { name, count, first: dollars(first), latest: dollars(latest), low: dollars(low), high: dollars(high) });

  // If large endpoints abbreviate to the same text, show the size of the
  // movement. The full high and low remain in the chart description.
  const upper = dollars(flat ? latest : high, true, wire);
  const lower = flat ? upper : dollars(low, true, wire);
  const showRange = upper === lower;
  return <div className={`sparkline is-${direction}`}>
    <svg width="100%" viewBox="0 0 1000 360" preserveAspectRatio="none" role="img">
      <title>{description}</title>
      <path className="sparkline-axis" d="M30 45H970M30 315H970M265 45V315M500 45V315M735 45V315" />
      <path className="sparkline-axis sparkline-axis-mid" d="M30 180H970" />
      {!flat && <polygon points={`30,315 ${points} 970,315`} fill="currentColor" opacity=".12" />}
      <polyline points={points} stroke="currentColor" fill="none" strokeWidth="1.5"
        strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <path d={`M970 ${endY}h.1`} stroke="currentColor" strokeWidth="5"
        strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
    {flat
      ? <span className="sparkline-axis-label is-steady" aria-hidden="true">{upper}</span>
      : <>
        <span className="sparkline-axis-label" aria-hidden="true">{showRange ? tr('chart.range') : upper}</span>
        <span className="sparkline-axis-label" aria-hidden="true">{showRange ? dollars(high - low, true, wire) : lower}</span>
      </>}
  </div>;
});
