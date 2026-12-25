import { memo, useMemo } from 'react';
import { DollarSign, TrendingUp } from 'lucide-react';
import { buyAds, effectiveAdCost, lowerPrice, MIN_CLIP_PRICE, PRICE_SLIDER_MAX, raisePrice, setPrice } from '../../game/actions';
import { A, hasActiveArtifact } from '../../game/artifacts';
import { game } from '../../game/runtime';
import { averageRevenue, marketQuote, REVENUE_WINDOW_SECONDS } from '../../game/systems/business';
import { localizedCompact, localizedNumber, localizedShort, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { estimateSales, type SalesWindow } from '../../store/sales';
import type { DisplaySnapshot, Histories } from '../../store/useGameStore';
import { ActionGroup } from '../ui/ActionGroup';
import { Btn } from '../ui/Btn';
import { OrderReceiver } from '../ui/OrderReceiver';
import { SectionCard } from '../ui/SectionCard';
import { PriceSlider } from '../ui/Slider';
import { Sparkline } from '../ui/Sparkline';
import { WireMarket } from './WireMarket';

type Quote = ReturnType<typeof marketQuote>;

const PriceControl = memo(function PriceControl({ value, quote }: { value: number; quote: Quote }) {
  useLocale();
  const price = `$${localizedNumber(value, 2)}`;
  const warning = quote.orderSize === 0 ? 'market-cutoff' : undefined;
  return <>
    <div className="stat-row" style={{ marginBottom: 4 }}>
      <span className="stat-label">{tr('businessPanel.pricePerClip')}</span>
      <span className="stat-value">{price}</span>
    </div>
    <ActionGroup className="row price-controls" aria-label={tr('businessPanel.pricePerClip')} aria-description={price}>
      <Btn holdRepeat onClick={() => game.act(lowerPrice)} disabled={value <= MIN_CLIP_PRICE}
        aria-label={tr('businessPanel.decreasePrice')}>−</Btn>
      <div style={{ flex: 1, minWidth: 0 }}>
        <PriceSlider className="price-slider" min={MIN_CLIP_PRICE} max={Math.max(PRICE_SLIDER_MAX, value)}
          step={0.01} value={value} fill onInput={v => game.act(setPrice, v)}
          aria-label={tr('businessPanel.pricePerClip')} aria-valuetext={price} aria-describedby={warning} />
      </div>
      <Btn holdRepeat onClick={() => game.act(raisePrice)} aria-label={tr('businessPanel.increasePrice')}>+</Btn>
    </ActionGroup>
    <div aria-live="polite" id="market-cutoff">{warning && <p className="market-warning">
      {quote.sellingPrice === null ? tr('businessPanel.noOrders')
        : tr('businessPanel.lowerPrice', { price: localizedNumber(quote.sellingPrice, 2) })}
    </p>}</div>
  </>;
});

function measuredOver(seconds: number): string {
  return seconds > 0 ? tr('businessPanel.measuredOver', { seconds: localizedNumber(seconds, Number.isInteger(seconds) ? 0 : 2) })
    : tr('businessPanel.measuring');
}

function Rate({ value, money, period }: { value: number | null; money?: boolean; period?: string }) {
  if (value === null) return <td title={period} aria-label={period}>—</td>;
  const format = (amount: string) => money ? tr('businessPanel.s2', { avgRev: amount })
    : tr('businessPanel.s3', { avgSales: amount });
  const full = value > 0 && value < .01 ? tr(money ? 'businessPanel.smallRevenue' : 'businessPanel.smallSale')
    : format(localizedNumber(value, 2));
  const label = period ? `${full} · ${period}` : full;
  return <td title={label} aria-label={label}>{value >= 1000 ? format(localizedShort(value)) : full}</td>;
}

interface TrackerProps { income: readonly number[]; sales: SalesWindow; estimate: number; price: number }

const RevTracker = memo(function RevTracker({ income, sales, estimate, price }: TrackerProps) {
  useLocale();
  const description = tr('businessPanel.estimateHelp', { seconds: REVENUE_WINDOW_SECONDS });
  return <table className="rev-tracker" aria-label={tr('projects.42.title')}>
    <thead><tr>
      <th scope="col">{tr('projects.42.title')}</th>
      <th scope="col">{tr('businessPanel.recentAvg')}</th>
      <th scope="col" title={description} aria-description={description}>
        {tr('businessPanel.estimateAt', { price: localizedNumber(price, 2) })}
      </th>
    </tr></thead>
    <tbody>
      <tr>
        <th scope="row">{tr('businessPanel.revenueRate')}</th>
        <Rate money value={income.length ? averageRevenue(income) : null} period={measuredOver(income.length)} />
        <Rate money value={estimate * price} />
      </tr>
      <tr>
        <th scope="row">{tr('businessPanel.avgClipsSoldSec')}</th>
        <Rate value={sales.clipsPerSecond} period={measuredOver(sales.seconds)} />
        <Rate value={estimate} />
      </tr>
    </tbody>
  </table>;
});

interface MarketingProps { level: number; cost: number; discount: boolean; affordable: boolean; quote: Quote }

const Marketing = memo(function Marketing({ level, cost, discount, affordable, quote }: MarketingProps) {
  useLocale();
  const { multiplier, chancePercent, orderSize } = quote;
  const rounded = Math.round(chancePercent * 10) / 10;
  const chance = rounded === 100 && chancePercent < 100 ? tr('businessPanel.nearlyCertain')
    : tr('businessPanel.chance', { value: localizedNumber(rounded, Number.isInteger(rounded) ? 0 : 1) });
  return <SectionCard titleKey="businessPanel.marketing" className="marketing-panel" icon={<TrendingUp size={14} />}>
    <div className="machine-readout">
      <OrderReceiver chance={chancePercent} />
      <div>
        <div className="stat-row" id="marketing-level">
          <span className="stat-label">{tr('businessPanel.level')}</span>
          <span className="stat-value">{localizedNumber(level)}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{tr('businessPanel.effectiveness')}</span>
          <span className="stat-value">{tr('businessPanel.multiplier', { value: localizedNumber(multiplier, 2) })}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{tr('businessPanel.orderChance')}</span>
          <span className="stat-value">{chance}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{tr('businessPanel.orderSize')}</span>
          <span className="stat-value">{orderSize < 1e6 ? localizedNumber(orderSize) : localizedCompact(orderSize)}</span>
        </div>
      </div>
    </div>
    <ActionGroup className="row marketing-actions" aria-label={tr('businessPanel.marketing')} aria-describedby="marketing-level">
      <Btn holdRepeat onClick={() => game.act(buyAds)} disabled={!affordable}
        aria-describedby={discount ? 'marketing-discount' : undefined}>
        {tr('businessPanel.advertize', { adCost: localizedNumber(cost, Number.isInteger(cost) ? 0 : 2) })}
      </Btn>
      {discount && <span id="marketing-discount">{tr('artifacts.markovs_blanket.effect')}</span>}
    </ActionGroup>
  </SectionCard>;
});

interface Props { snap: DisplaySnapshot; histories: Histories; sales: SalesWindow | null }

export function MarketPanel({ snap: s, histories, sales }: Props) {
  useLocale();
  const { margin, marketingLvl, marketingEffectiveness, demandBoost, prestigeU } = s;
  const quote = useMemo(() => marketQuote({ margin, marketingLvl, marketingEffectiveness, demandBoost, prestigeU }),
    [margin, marketingLvl, marketingEffectiveness, demandBoost, prestigeU]);
  const adCost = effectiveAdCost(s);
  return <>
    <SectionCard className="business-panel" titleKey="businessPanel.business" icon={<DollarSign size={14} />}>
      <div className="stat-row">
        <span className="stat-label">{tr('businessPanel.funds')}</span>
        <span className="stat-value-lg">${localizedNumber(s.funds, 2)}</span>
      </div>
      {sales && <>
        <div style={{ marginTop: 4 }}><Sparkline data={histories.revenue} metric="funds" /></div>
        <RevTracker income={s.incomeTracker} sales={sales} estimate={estimateSales(s, quote)} price={margin} />
      </>}
      <hr className="divider" />
      <PriceControl value={s.margin} quote={quote} />
      <hr className="divider" />
      <div className="stat-row">
        <span className="stat-label">{tr('businessPanel.wire')}</span>
        <span className="stat-value">{localizedCompact(s.wire)}</span>
      </div>
      <WireMarket cost={s.wireCost} basePrice={s.wireBasePrice}
        canAfford={s.funds >= s.wireCost} portal={hasActiveArtifact(s, A.UNSTABLE_WIRE_PORTAL)}
        buyer={s.wireBuyerFlag === 1 ? s.wireBuyerStatus === 1 : null}
        history={sales ? histories.wireCost : null} />
    </SectionCard>
    <Marketing level={s.marketingLvl} quote={quote} cost={adCost} discount={adCost !== s.adCost} affordable={s.funds >= adCost} />
  </>;
}
