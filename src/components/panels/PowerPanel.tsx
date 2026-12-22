import { localizedNumber as formatWithCommas, localizedUtilization, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { Battery } from 'lucide-react';
import { SectionCard } from '../ui/SectionCard';
import { chargeSegments, PowerGrid } from '../ui/PowerGrid';
import { EquipmentControls } from './EquipmentControls';
import { DisplaySnapshot } from '../../store/useGameStore';
import { A, activeArtifactMultiplier } from '../../game/artifacts';
import { projectedPower } from '../../game/systems/space';

interface Props { snap: DisplaySnapshot; }

export function PowerPanel({ snap: s }: Props) {
  useLocale();

  const production  = s.farmLevel * s.farmRate * activeArtifactMultiplier(s, A.OSCILLONS_ANTI_SUN);
  const factoryDraw = s.factoryLevel * s.factoryPowerRate;
  const droneDraw   = (s.harvesterLevel + s.wireDroneLevel) * s.dronePowerRate;
  const consumption = factoryDraw + droneDraw;
  const performance = s.factoryLevel === 0 && s.harvesterLevel === 0 && s.wireDroneLevel === 0
    ? 0
    : projectedPower(s);
  const cap         = s.batteryLevel * s.batterySize;
  const storedPct   = cap > 0 ? Math.min(100, (s.storedPower / cap) * 100) || 0 : 0;

  return (
    <SectionCard titleKey="powerPanel.power" icon={<Battery size={14} />}>
      <PowerGrid production={production} demand={consumption} charge={chargeSegments(s.storedPower, cap)} />
      <div className="stat-row">
        <span className="stat-label">{tr("powerPanel.factoryDronePerformance")}</span>
        <span className="stat-value">{localizedUtilization(performance, 0)}</span>
      </div>

      <hr className="divider" />

      <div className="stat-row">
        <span className="stat-label">{tr("powerPanel.consumption")}</span>
        <span className="stat-value">{tr("powerPanel.mw", { consumption: formatWithCommas(consumption) })}</span>
      </div>
      <div style={{ fontSize: 'var(--mobile-label-size, 10px)', color: 'var(--text-muted)', paddingLeft: 8, marginTop: 2, lineHeight: 1.5 }}>{tr("powerPanel.factories")}{formatWithCommas(factoryDraw)}{tr("powerPanel.mw2")}<br />{tr("powerPanel.drones")}{formatWithCommas(droneDraw)}{tr("powerPanel.mw2")}</div>

      <div className="stat-row" style={{ marginTop: 6 }}>
        <span className="stat-label">{tr("powerPanel.production")}</span>
        <span className="stat-value">{tr("powerPanel.mw3", { production: formatWithCommas(production) })}</span>
      </div>

      <hr className="divider" />

      <div className="stat-row">
        <span className="stat-label">{tr("powerPanel.solarFarms")}</span>
        <span className="stat-value">{s.farmLevel}</span>
      </div>
      <EquipmentControls kind="farm" snap={s} />

      <hr className="divider" />

      <div className="stat-row">
        <span className="stat-label">{tr("powerPanel.storage")}</span>
        <span className="stat-value">{tr("powerPanel.mwS", { storedPower: formatWithCommas(s.storedPower, 0), cap: formatWithCommas(cap) })}</span>
      </div>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${storedPct}%` }} />
      </div>

      <div className="stat-row" style={{ marginTop: 6 }}>
        <span className="stat-label">{tr("powerPanel.batteries")}</span>
        <span className="stat-value">{s.batteryLevel}</span>
      </div>
      <EquipmentControls kind="battery" snap={s} />
    </SectionCard>
  );
}
