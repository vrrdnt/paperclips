import { memo, useContext, useId } from 'react';
import { useGraphics } from '../../browser/display';
import { Atom } from 'lucide-react';
import { tr, localizedNumber } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { PanelVisibility } from '../ui/PanelVisibility';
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

export function QuantumPanel({ snap }: { snap: DisplaySnapshot }) {
  const active = useContext(PanelVisibility);
  if (snap.qFlag !== 1 || (snap.dismantle >= 5 && snap.endTimer4 >= 250)) return null;
  return <Readout snap={snap} active={active} />;
}

// Keep the pulse, meter values and needles on the same sample while covered.
const Readout = memo(function Readout({ snap: s }: { snap: DisplaySnapshot; active: boolean }) {
  useLocale();
  const readingId = useId();
  const graphics = useGraphics();
  const reduced = useReducedMotion();
  const { potential, coherence, operations, limited } = quantumPulse(s);
  const color = potential > 0 ? 'var(--success)' : potential < 0 ? 'var(--danger)' : 'var(--text-dim)';

  return (
    <SectionCard titleKey="quantumPanel.quantumComputing" icon={<Atom size={14} />}>
      <div className="stat-row">
        <span className="stat-label">{tr('quantumPanel.qubitsActive')}</span>
        <span className="stat-value">{tr('quantumPanel.text', { nextQchip: s.nextQchip, length: s.qChips.length })}</span>
      </div>
      <div className="stat-row" id={readingId}>
        <span className="stat-label">{tr('quantumPanel.computePotential')}</span>
        <span className="stat-value" style={{ color }}>{formatOps(potential)}</span>
      </div>
      {graphics && !reduced && <div className="quantum-readiness" aria-hidden="true">
        <div className="quantum-readiness-fill" style={{ width: `${coherence * 100}%` }} />
      </div>}

      {graphics && <QuantumInstrument chips={s.qChips} activeCount={s.nextQchip} reduced={reduced} />}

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
}, (before, after) => !before.active && !after.active);
