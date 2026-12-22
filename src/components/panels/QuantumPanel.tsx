import { useId } from 'react';
import { Atom } from 'lucide-react';
import { tr, localizedNumber } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { SectionCard } from '../ui/SectionCard';
import { Btn } from '../ui/Btn';
import { QuantumInstrument } from '../ui/QuantumInstrument';
import type { DisplaySnapshot } from '../../store/useGameStore';
import { game } from '../../game/runtime';
import { qComp } from '../../game/actions';
import { quantumPulse } from '../../game/systems/computing';
import { useReducedMotion } from '../../hooks/useReducedMotion';

function formatOps(value: number) {
  return tr('quantumPanel.ops', { value1: value > 0 ? '+' : '', qPotential: localizedNumber(value) });
}

export function QuantumPanel({ snap: s }: { snap: DisplaySnapshot }) {
  useLocale();
  const readingId = useId();
  const reduced = useReducedMotion();
  if (s.qFlag !== 1 || (s.dismantle >= 5 && s.endTimer4 >= 250)) return null;

  const { potential, coherence, operations, limited } = quantumPulse(s);
  const color = potential > 0 ? 'var(--success)' : potential < 0 ? 'var(--danger)' : 'var(--text-dim)';

  return (
    <SectionCard title={tr('quantumPanel.quantumComputing')} icon={<Atom size={14} />}>
      <div className="stat-row">
        <span className="stat-label">{tr('quantumPanel.qubitsActive')}</span>
        <span className="stat-value">{tr('quantumPanel.text', { nextQchip: s.nextQchip, length: s.qChips.length })}</span>
      </div>
      <div className="stat-row" id={readingId}>
        <span className="stat-label">{tr('quantumPanel.computePotential')}</span>
        <span className="stat-value" style={{ color }}>{formatOps(potential)}</span>
      </div>
      {!reduced && <div className="quantum-readiness" aria-hidden="true">
        <div className="quantum-readiness-fill" style={{ width: `${coherence * 100}%` }} />
      </div>}

      <QuantumInstrument chips={s.qChips} activeCount={s.nextQchip} reduced={reduced} />

      {s.dismantle < 5 && (
        <div className="quantum-controls">
          <Btn variant={coherence > 0.72 ? 'success' : 'default'} holdRepeat
            aria-describedby={limited ? `${readingId} ${readingId}-gain` : readingId}
            onClick={() => { game.act(qComp); }}>{tr('quantumPanel.quantumCompute')}</Btn>
          {limited && <span id={`${readingId}-gain`} className="stat-label">
            {tr('quantumPanel.afterLimit')} <bdi>{formatOps(operations - s.operations)}</bdi>
          </span>}
        </div>
      )}
    </SectionCard>
  );
}
