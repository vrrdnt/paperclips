import { tr, localizedCompact as spellf, localizedNumber as formatWithCommas } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { Paperclip } from 'lucide-react';
import { SectionCard } from '../ui/SectionCard';
import { MarketPanel } from './MarketPanel';
import { WireProductionPanel } from './SpacePanel';
import { Btn } from '../ui/Btn';
import type { DisplaySnapshot, Histories } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { clipClick, makeFactory, factoryReboot } from '../../game/actions';
import { productionForecast } from '../../game/systems/space';
import type { SalesWindow } from '../../store/sales';

interface Props { snap: DisplaySnapshot; histories: Histories; sales: SalesWindow | null; }

export function BusinessPanel({ snap: s, histories, sales }: Props) {
  useLocale();
  const showPostHumanRate = s.humanFlag === 0 && s.dismantle < 3;
  const showFactorySection = s.factoryFlag === 1 && !(s.spaceFlag === 1 && s.dismantle >= 3);
  const line = !s.humanFlag && s.dismantle < 2 && (s.harvesterFlag || s.wireDroneFlag)
    ? productionForecast(s) : null;
  // A working press can consume the entire delivery every tick, leaving
  // an empty spool even at full output.
  const factoriesWaitingOnWire = s.spaceFlag === 1 && s.factoryLevel >= 1 && (line?.wire ?? s.wire) < 1;

  return (
    <>
      {/* Clip maker */}
      <SectionCard titleKey="gameHeader.paperclips" icon={<Paperclip size={14} />} className="clip-maker">
        <div className="stat-row">
          <span className="stat-label">{s.humanFlag === 1 ? tr("businessPanel.clipsProduced") : tr("businessPanel.clipsMade")}</span>
          <span className="stat-value-lg">{spellf(s.clips)}</span>
        </div>
        {s.humanFlag === 1 && (
          <>
            <div className="stat-row">
              <span className="stat-label">{tr("businessPanel.unsoldClips")}</span>
              <span className="stat-value">{spellf(s.unsoldClips)}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">{tr("businessPanel.productionRate")}</span>
              <span className="stat-value">{tr("businessPanel.s", { clipRate: formatWithCommas(s.clipRate, 1) })}</span>
            </div>
            <div style={{ marginTop: 8 }}>
              <Btn variant="primary" full holdRepeat onClick={() => { game.act(clipClick); }} disabled={s.wire < 1}>{tr("businessPanel.makePaperclip")}</Btn>
            </div>
          </>
        )}

        {s.humanFlag === 0 && s.dismantle >= 4 && (
          <div style={{ marginTop: 8 }}>
            <Btn variant="primary" full holdRepeat onClick={() => { game.act(clipClick); }} disabled={s.wire < 1}>{tr("businessPanel.makePaperclip")}</Btn>
          </div>
        )}

        {s.humanFlag === 0 && (
          <>
            {showPostHumanRate && (
              <div className="stat-row">
                <span className="stat-label">{tr("businessPanel.clipsSec")}</span>
                <span className="stat-value">{spellf(s.clipRate)}</span>
              </div>
            )}
            <div className="stat-row">
              <span className="stat-label">{tr("businessPanel.unusedClips")}</span>
              <span className="stat-value">{spellf(s.unusedClips)}</span>
            </div>
            {showFactorySection && (
              <>
                <hr className="divider" />
                {/* In space, probes build factories — show the count only. */}
                {s.spaceFlag === 1 ? (
                  <>
                    <div className="stat-row">
                      <span className="stat-label">{tr("businessPanel.factories")}</span>
                      <span className="stat-value">{spellf(s.factoryLevel)}</span>
                    </div>
                    {factoriesWaitingOnWire && (
                      <div className="idle-note">{tr("businessPanel.factoriesIdleNoWireAvailable")}</div>
                    )}
                  </>
                ) : (
                  <>
                    {s.factoryLevel < 50 && (
                      <div className="stat-row">
                        <span className="stat-label">{tr("businessPanel.nextUpgradeAt")}</span>
                        <span className="stat-value dim">{tr("businessPanel.factories2", { value1: s.factoryLevel < 10 ? 10 : s.factoryLevel < 20 ? 20 : 50 })}</span>
                      </div>
                    )}
                    <div className="stat-row">
                      <span className="stat-label">{tr("businessPanel.factories")}</span>
                      <span className="stat-value">{formatWithCommas(s.factoryLevel)}</span>
                    </div>
                    <div className="row" style={{ marginTop: 4 }}>
                      <Btn holdRepeat onClick={() => { game.act(makeFactory); }}
                        aria-label={tr('equipment.buildFactory')} title={tr('equipment.cost', { amount: spellf(s.factoryCost) })}
                        disabled={s.unusedClips < s.factoryCost}>{tr("businessPanel.build", { factoryCost: spellf(s.factoryCost) })}</Btn>
                      {s.factoryLevel > 0 && (
                        <Btn onClick={() => { game.act(factoryReboot); }}
                          aria-label={tr('equipment.disassemble', { item: tr('businessPanel.factories') })}
                          title={tr("businessPanel.clips", { factoryBill: spellf(s.factoryBill) })}>{tr("businessPanel.disassembleAll")}</Btn>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </SectionCard>

      {s.humanFlag === 1 ? <MarketPanel snap={s} histories={histories} sales={sales} />
        : <WireProductionPanel snap={s} line={line} />}
    </>
  );
}
