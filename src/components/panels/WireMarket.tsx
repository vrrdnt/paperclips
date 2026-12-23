import { memo, useId } from 'react';
import { buyWire, toggleWireBuyer } from '../../game/actions';
import { game } from '../../game/runtime';
import { useKeyboardRecovery } from '../../hooks/useKeyboardRecovery';
import { localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { Btn } from '../ui/Btn';
import { Sparkline } from '../ui/Sparkline';

interface Props {
  cost: number;
  basePrice: number;
  canAfford: boolean;
  portal: boolean;
  buyer: boolean | null;
  history: readonly number[] | null;
}

export const WireMarket = memo(function WireMarket({ cost, basePrice, canAfford, portal, buyer, history }: Props) {
  useLocale();
  const portalId = useId();
  const recovery = useKeyboardRecovery();
  const wireCost = localizedNumber(cost, Number.isInteger(cost) ? 0 : 2);
  const above = cost > basePrice;
  const below = cost < basePrice;
  const color = above ? 'var(--danger)' : below ? 'var(--success)' : 'var(--text-muted)';
  const comparison = tr(above ? 'businessPanel.wireAbove' : below ? 'businessPanel.wireBelow' :
    'businessPanel.wireAtBase', { base: localizedNumber(basePrice, 2) });

  return <>
    <div className="stat-row" style={{ marginTop: history ? 4 : 0 }}>
      <span className="stat-label">{tr('businessPanel.wireCost')}</span>
      <span className="stat-value">
        ${wireCost}{'\u00a0'}<span role="img" aria-label={comparison} title={comparison}
          style={{ color, fontSize: 'var(--mobile-label-size, 10px)' }}>{above ? '▲' : below ? '▼' : '–'}</span>
      </span>
    </div>
    {history && <div style={{ marginTop: 4 }}><Sparkline data={history} metric="wireCost" /></div>}
    <div {...recovery} role="group" aria-label={tr('businessPanel.wire')} className="row wire-orders" style={{ marginTop: 6 }}>
      <Btn holdRepeat onClick={() => { game.act(buyWire); }} disabled={!canAfford && !portal}
        aria-describedby={portal ? portalId : undefined}>{tr('businessPanel.buyWire', { wireCost })}</Btn>
      {buyer !== null && (
        <Btn onClick={() => { game.act(toggleWireBuyer); }} aria-pressed={buyer} variant={buyer ? 'success' : 'default'}>
          {tr('businessPanel.wirebuyer', { value1: tr(buyer ? 'businessPanel.on' : 'businessPanel.off') })}
        </Btn>
      )}
    </div>
    {portal && <p className="idle-note" id={portalId}>{tr('artifacts.unstable_wire_portal.effect')}</p>}
  </>;
});
