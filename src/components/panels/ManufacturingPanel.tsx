import { memo, useId } from 'react';
import { Settings } from 'lucide-react';
import { localizedNumber, localizedScientific, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { SectionCard } from '../ui/SectionCard';
import { Btn } from '../ui/Btn';
import { ClipperLine } from '../ui/ClipperLine';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { makeClipper, makeMegaClipper } from '../../game/actions';
import { A, hasActiveArtifact } from '../../game/artifacts';
import { TICK_MS } from '../../game/engine';
import {
  autoClipperOutput, megaClipperOutput, clipperPayout,
  CLIPPER_PAYOUT_CHANCE, MEGA_BONUS_CHANCE, EXTRA_MEGA_CLIPPERS,
} from '../../game/production';

interface MachineProps {
  mega: boolean;
  count: number;
  cost: number;
  balance: 'ready' | 'short' | 'rounded';
  bonus: boolean;
  unit: number;
  capacity: number;
  hasWire: boolean;
}

function balanceAt(funds: number, cost: number): MachineProps['balance'] {
  if (funds >= cost) return 'ready';
  return cost - funds < .01 && funds.toFixed(2) === cost.toFixed(2) ? 'rounded' : 'short';
}

function rateText(perTick: number): string {
  const rate = perTick * (1000 / TICK_MS);
  const decimals = Math.round(rate * 100) % 10 === 0 ? 1 : 2;
  return tr('manufacturingPanel.perSecond', { rate: rate >= 1e12 ? localizedScientific(rate) : localizedNumber(rate, decimals) });
}

const Machine = memo(function Machine({ mega, count, cost, balance, bonus, unit, capacity, hasWire }: MachineProps) {
  useLocale();
  const note = useId();
  const price = localizedNumber(cost, 2);
  const offer = mega ? tr('manufacturingPanel.buyMegaclipper', { megaClipperCost: price })
    : tr('manufacturingPanel.buyAutoclipper', { clipperCost: price });
  return <div className="machine">
    <div className="machine-readout">
      <ClipperLine mega={mega} running={count > 0 && hasWire} />
      <div>
        <div className="stat-row">
          <span className="stat-label">{tr(mega ? 'manufacturingPanel.megaclippers' : 'manufacturingPanel.autoclippers')}</span>
          <span className="stat-value">{localizedNumber(count)}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{tr('manufacturingPanel.each')}</span>
          <span className="stat-value">{rateText(unit)}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">{tr('manufacturingPanel.rate')}</span>
          <span className="stat-value">{rateText(capacity)}</span>
        </div>
      </div>
    </div>
    <div className="machine-purchase">
      <Btn holdRepeat disabled={balance !== 'ready'} onClick={() => game.act(mega ? makeMegaClipper : makeClipper)}
        aria-describedby={bonus || balance === 'rounded' ? note : undefined}>{offer}</Btn>
      <div id={note}>
        {bonus && <p className="machine-note machine-bonus">{mega
          ? tr('manufacturingPanel.bonus', { chance: MEGA_BONUS_CHANCE * 100, extra: EXTRA_MEGA_CLIPPERS })
          : tr('manufacturingPanel.payout', { chance: CLIPPER_PAYOUT_CHANCE * 100, payout: localizedNumber(clipperPayout(count + 1)) })}</p>}
        {balance === 'rounded' && <p className="machine-note">{tr('manufacturingPanel.shortfall')}</p>}
      </div>
    </div>
  </div>;
});

export function ManufacturingPanel({ snap: s }: { snap: DisplaySnapshot }) {
  useLocale();
  if (!s.autoClipperFlag || !s.humanFlag) return null;
  const hasWire = s.wire >= 1;
  return (
    <SectionCard titleKey="manufacturingPanel.manufacturing" icon={<Settings size={14} />} className="manufacturing-panel">
      <Machine mega={false} count={s.clipmakerLevel} hasWire={hasWire} cost={s.clipperCost}
        balance={balanceAt(s.funds, s.clipperCost)}
        bonus={hasActiveArtifact(s, A.SATOSHIS_PYRAMID)} unit={autoClipperOutput(s, 1)} capacity={autoClipperOutput(s)} />
      {s.megaClipperFlag === 1 && <>
        <hr className="divider" />
        <Machine mega count={s.megaClipperLevel} hasWire={hasWire} cost={s.megaClipperCost}
          balance={balanceAt(s.funds, s.megaClipperCost)}
          bonus={hasActiveArtifact(s, A.HEX_MEGA_LOYALTY)} unit={megaClipperOutput(s, 1)} capacity={megaClipperOutput(s)} />
      </>}
      {!hasWire && (s.clipmakerLevel > 0 || s.megaClipperLevel > 0) &&
        <p className="market-warning">{tr('manufacturingPanel.outOfWire')}</p>}
    </SectionCard>
  );
}
