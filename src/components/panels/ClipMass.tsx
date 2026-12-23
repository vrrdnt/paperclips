import { localizedShort, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';

// Representative masses in grams. The scale is illustrative, independent
// of the simulation's matter accounting. See docs/architecture.md for sources.
const comparisons = [
  [1, 'clip'], [5, 'nickel'], [250, 'glass'], [1000, 'liter'], [70000, 'person'],
  [1.5e6, 'car'], [4.196e8, 'iss'], [2.5e9, 'pool'], [1e15, 'lake'], [1.335e24, 'sea'],
  [7.3e25, 'moon'], [5.97e27, 'earth'], [1.898e30, 'jupiter'], [1.99e33, 'sun'],
  [7.96e39, 'center'], [2.985e45, 'galaxy'],
] as const;

export function clipMass(clips: number) {
  const grams = Number.isFinite(clips) ? Math.max(0, clips) : 0;
  let index = comparisons.length - 1;
  while (index > 0 && grams < comparisons[index][0]) index--;
  const [base, object] = comparisons[index];
  const [unit, scale] = grams >= 1e6 ? ['t', 1e6] as const : grams >= 1000 ? ['kg', 1000] as const : ['g', 1] as const;
  return { mass: grams / scale, unit, multiple: grams / base, object };
}

export function ClipMass({ clips }: { clips: number }) {
  useLocale();
  const { mass, unit, multiple, object } = clipMass(clips);
  return <div className="clip-mass" title={tr('mass.basis')}>
    <span>{tr('mass.label')}</span>
    <span className="clip-weight">
      <strong>{localizedShort(mass)} {unit}</strong>
      <span>{multiple > 0 ? tr('mass.equal', { amount: localizedShort(multiple), object: tr(`mass.${object}`) })
        : tr('mass.empty')}</span>
    </span>
  </div>;
}
