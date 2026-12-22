// The first purchase always uses the price in the save. Subsequent prices
// depend on the level after each build, including after a discounted reboot.
const dronePrice = (level: number) => Math.pow(level + 1, 2.25) * 1_000_000;
export const nextEquipmentPrice = {
  harvester: dronePrice,
  wireDrone: dronePrice,
  farm: (level: number) => Math.pow(level + 1, 2.78) * 100_000_000,
  battery: (level: number) => Math.pow(level + 1, 2.54) * 10_000_000,
};

export type Equipment = keyof typeof nextEquipmentPrice;

export function equipmentBatches(kind: Equipment, level: number, firstPrice: number) {
  const price = nextEquipmentPrice[kind];
  let total = firstPrice;
  let included = 1;
  return [10, 100, 1000].map(quantity => {
    while (included < quantity) {
      total += price(level + included);
      included++;
    }
    const cost = total;
    // Adding a quote and subtracting individual prices can round differently.
    // Near the threshold, check the same sequence as the purchase command.
    function canAfford(clips: number) {
      if (!Number.isFinite(cost)) return false;
      if (Math.abs(clips - cost) > 4 * Number.EPSILON * quantity * cost) return clips >= cost;
      let remaining = clips;
      for (let i = 0; i < quantity; i++) {
        const unit = i === 0 ? firstPrice : price(level + i);
        if (remaining < unit) return false;
        remaining -= unit;
      }
      return true;
    }
    return { quantity, cost, canAfford };
  });
}
