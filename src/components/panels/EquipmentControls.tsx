import { useMemo } from 'react';
import { localizedCompact, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import {
  makeHarvester, makeWireDrone, makeFarm, makeBattery,
  harvesterReboot, wireDroneReboot, farmReboot, batteryReboot,
} from '../../game/actions';
import { equipmentBatches, type Equipment } from '../../game/equipment';
import { game } from '../../game/runtime';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { Btn } from '../ui/Btn';

const controls = {
  harvester: { item: 'spacePanel.harvesterDrones', label: 'equipment.buildHarvester', build: makeHarvester, disassemble: harvesterReboot },
  wireDrone: { item: 'spacePanel.wireDrones', label: 'equipment.buildWireDrone', build: makeWireDrone, disassemble: wireDroneReboot },
  farm: { item: 'powerPanel.solarFarms', label: 'equipment.buildFarm', build: makeFarm, disassemble: farmReboot },
  battery: { item: 'powerPanel.batteries', label: 'equipment.buildBattery', build: makeBattery, disassemble: batteryReboot },
} as const;

export function EquipmentControls({ kind, snap }: { kind: Equipment; snap: DisplaySnapshot }) {
  useLocale();
  const { item, label, build, disassemble } = controls[kind];
  const name = tr(item);
  const level = snap[`${kind}Level`];
  const cost = snap[`${kind}Cost`];
  const refund = snap[`${kind}Bill`];
  const batches = useMemo(() => equipmentBatches(kind, level, cost), [kind, level, cost]);

  return (
    <div className="drone-build-controls" role="group" aria-label={name}>
      <Btn className="drone-build-primary" holdRepeat onClick={() => { game.act(build); }}
        aria-label={tr(label)} title={tr('equipment.cost', { amount: localizedCompact(cost) })}
        disabled={snap.unusedClips < cost}>
        <span>{tr('powerPanel.build')}</span>
        <span className="drone-build-cost">({localizedCompact(cost)})</span>
      </Btn>
      {batches.map(batch => (
        <Btn key={batch.quantity} className="drone-batch-btn" holdRepeat
          onClick={() => { game.act(build, batch.quantity); }}
          aria-label={tr('equipment.buildBatch', { quantity: batch.quantity, item: name })}
          title={tr('equipment.cost', { amount: localizedCompact(batch.cost) })}
          disabled={!batch.canAfford(snap.unusedClips)}>
          {`×${batch.quantity}`}
        </Btn>
      ))}
      {level > 0 && (
        <div className="drone-disassemble-row">
          <Btn variant="danger" onClick={() => { game.act(disassemble); }}
            aria-label={tr('equipment.disassemble', { item: name })}
            title={tr(kind === 'battery' ? 'equipment.batteryRefund' : 'equipment.refund', { amount: localizedCompact(refund) })}>
            {tr('businessPanel.disassembleAll')}
          </Btn>
        </div>
      )}
    </div>
  );
}
