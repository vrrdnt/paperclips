import { memo, useMemo } from 'react';
import { DollarSign, TrendingUp } from 'lucide-react';
import { buyAds, effectiveAdCost, lowerPrice, MIN_CLIP_PRICE, PRICE_SLIDER_MAX, raisePrice, setPrice } from '../../game/actions';
import { A, hasActiveArtifact } from '../../game/artifacts';
import { game } from '../../game/runtime';
import { averageRevenue, marketQuote } from '../../game/systems/business';
import { localizedCompact, localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import type { SalesWindow } from '../../store/sales';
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

const RevTracker = memo(function RevTracker({ income, sales }: { income: readonly number[]; sales: SalesWindow }) {
  useLocale();
  const rate = sales.clipsPerSecond;
  const revenue = averageRevenue(income);
  const showRevenue = revenue > 0 && revenue < .01 ? tr('businessPanel.smallRevenue')
    : tr('businessPanel.s2', { avgRev: localizedNumber(revenue, 2) });
  const showRate = rate === null ? '—' : rate > 0 && rate < .01 ? tr('businessPanel.smallSale')
    : tr('businessPanel.s3', { avgSales: rate < 1000 ? localizedNumber(rate, 2) : localizedCompact(rate) });
  const revenueWindow = measuredOver(income.length);
  const salesWindow = measuredOver(sales.seconds);
  return <div className="rev-tracker">
    <div className="stat-row" role="group" title={revenueWindow} aria-label={revenueWindow}>
      <span className="stat-label">{tr('businessPanel.revenueRate')}</span>
      <span className="stat-value">{income.length ? showRevenue : '—'}</span>
    </div>
    <div className="stat-row" role="group" title={salesWindow} aria-label={salesWindow}>
      <span className="stat-label">{tr('businessPanel.avgClipsSoldSec')}</span>
      <span className="stat-value">{showRate}</span>
    </div>
  </div>;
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
        <RevTracker income={s.incomeTracker} sales={sales} />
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
