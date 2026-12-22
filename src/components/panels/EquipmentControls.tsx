import { memo, useMemo } from 'react';
import { localizedCompact, localizedNumber, localizedShort, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import {
  makeFactory, makeHarvester, makeWireDrone, makeFarm, makeBattery,
  factoryReboot, harvesterReboot, wireDroneReboot, farmReboot, batteryReboot,
} from '../../game/actions';
import { equipmentBatches, type Equipment } from '../../game/equipment';
import { game } from '../../game/runtime';
import { useKeyboardRecovery } from '../../hooks/useKeyboardRecovery';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { Btn } from '../ui/Btn';

const controls = {
  factory: { item: 'businessPanel.factories', label: 'equipment.buildFactory', build: makeFactory, disassemble: factoryReboot },
  harvester: { item: 'spacePanel.harvesterDrones', label: 'equipment.buildHarvester', build: makeHarvester, disassemble: harvesterReboot },
  wireDrone: { item: 'spacePanel.wireDrones', label: 'equipment.buildWireDrone', build: makeWireDrone, disassemble: wireDroneReboot },
  farm: { item: 'powerPanel.solarFarms', label: 'equipment.buildFarm', build: makeFarm, disassemble: farmReboot },
  battery: { item: 'powerPanel.batteries', label: 'equipment.buildBattery', build: makeBattery, disassemble: batteryReboot },
} as const;

type Kind = Equipment | 'factory';

export function EquipmentControls({ kind, snap }: { kind: Kind; snap: DisplaySnapshot }) {
  const level = snap[`${kind}Level`];
  const cost = snap[`${kind}Cost`];
  const batches = useMemo(() => kind === 'factory' ? [] : equipmentBatches(kind, level, cost), [kind, level, cost]);
  let affordable = snap.unusedClips >= cost ? 1 : 0;
  for (const batch of batches) {
    if (!batch.canAfford(snap.unusedClips)) break;
    affordable = batch.quantity;
  }
  return <EquipmentButtons kind={kind} level={level} cost={cost} batches={batches}
    affordable={affordable} refund={snap[`${kind}Bill`]} charged={kind === 'battery' && snap.storedPower > 0} />;
}

interface ButtonProps {
  kind: Kind;
  level: number;
  cost: number;
  batches: ReturnType<typeof equipmentBatches>;
  affordable: number;
  refund: number;
  charged: boolean;
}

// Growing clip balances only affect these controls at a purchase boundary.
const EquipmentButtons = memo(function EquipmentButtons({ kind, level, cost, batches, affordable, refund, charged }: ButtonProps) {
  useLocale();
  const { item, label, build, disassemble } = controls[kind];
  const name = tr(item);
  const unitPrice = localizedCompact(cost);
  const factory = kind === 'factory';
  const credit = tr('equipment.returned', { amount: localizedShort(refund, 1) });
  // A held Enter must never turn a purchase into a disassembly, or vice versa.
  const recovery = useKeyboardRecovery();

  return (
    <div className={`equipment-controls ${factory ? 'factory-build-controls' : 'drone-build-controls'}`}
      role="group" aria-label={name} aria-description={tr('equipment.count', { count: localizedNumber(level) })} {...recovery}>
      <Btn className="equipment-build" holdRepeat onClick={() => { game.act(build); }}
        aria-label={tr(label)} title={tr('equipment.cost', { amount: unitPrice })}
        disabled={affordable === 0}>
        <span>{tr('powerPanel.build')}</span>
        <span className="equipment-price">({unitPrice})</span>
      </Btn>
      {batches.map(batch => (
        <Btn key={batch.quantity} className="drone-batch-btn" holdRepeat
          onClick={() => { game.act(build, batch.quantity); }}
          aria-label={tr('equipment.buildBatch', { quantity: batch.quantity, item: name })}
          title={tr('equipment.cost', { amount: localizedCompact(batch.cost) })}
          disabled={batch.quantity > affordable}>
          <span>{`×${batch.quantity}`}</span>
          <span className="equipment-price">{localizedShort(batch.cost, 1)}</span>
        </Btn>
      ))}
      {level > 0 && (
        <div className="equipment-return">
          <Btn className="equipment-disassemble" variant="danger" onClick={() => { game.act(disassemble); }}
            aria-label={tr('equipment.disassemble', { item: name })}
            title={tr(charged ? 'equipment.batteryRefund' : 'equipment.refund', { amount: localizedCompact(refund) })}>
            <span>{tr('businessPanel.disassembleAll')}</span>
            {factory && <span className="equipment-refund">{credit}</span>}
          </Btn>
          {!factory && (
            <span className="equipment-refund" aria-hidden="true">
              {credit}
              {charged && <span className="equipment-loss">{tr('equipment.clearEnergy')}</span>}
            </span>
          )}
        </div>
      )}
    </div>
  );
});
