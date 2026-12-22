import { memo } from 'react';
import { localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';

// Each needle and its corresponding sample on the trace share the same ink.
const channels = [
  ['quantum.symbol.gamma', 'quantum.particle.gamma', '#eee080'],
  ['quantum.symbol.electron', 'quantum.particle.electron', '#76cae6'],
  ['quantum.symbol.muon', 'quantum.particle.muon', '#94a8f4'],
  ['quantum.symbol.tau', 'quantum.particle.tau', '#d5a2ef'],
  ['quantum.symbol.neutrino', 'quantum.particle.neutrino', '#80d8a6'],
  ['quantum.symbol.up', 'quantum.particle.up', '#ff9684'],
  ['quantum.symbol.down', 'quantum.particle.down', '#84bff2'],
  ['quantum.symbol.strange', 'quantum.particle.strange', '#f2b469'],
  ['quantum.symbol.charm', 'quantum.particle.charm', '#94d1dd'],
  ['quantum.symbol.gluon', 'quantum.particle.gluon', '#dadada'],
] as const;

// Engrave the scale once. Only the moving coil rotates around the brass pin.
const scale = Array.from({ length: 13 }, (_, index) => {
  const radians = (index - 6) * Math.PI / 18;
  const point = (r: number) => `${(34 + r * Math.sin(radians)).toFixed(1)} ${(33 - r * Math.cos(radians)).toFixed(1)}`;
  return `M${point(29)}L${point(index % 3 === 0 ? 24 : 26.5)}`;
}).join('');

const face = (
  <g fill="none" stroke="currentColor" strokeLinecap="round">
    <path d="M8.9 18.5A29 29 0 0 1 59.1 18.5" opacity=".68" />
    <path d={scale} />
    <path d="M5 29h6m46 0h6m-3 -3v6" strokeWidth="1.4" />
    <path d="M22 33a12 12 0 0 1 24 0" opacity=".3" />
  </g>
);

const Channel = memo(function Channel({ index, level, reduced }: {
  index: number;
  level: number | null;
  reduced: boolean;
}) {
  useLocale();
  const [symbol, name, ink] = channels[index];
  const label = tr('quantumPanel.channel', { name: tr(name) });
  const reading = level === null ? '—' : (level > 0 ? '+' : '') + localizedNumber(level, 2);
  const semantics = level === null
    ? { role: 'img', 'aria-label': tr('quantumPanel.inactive', { name: tr(name) }) }
    : { role: 'meter', 'aria-label': label, 'aria-valuemin': -1, 'aria-valuemax': 1, 'aria-valuenow': level, 'aria-valuetext': reading };
  return (
    <div className="quantum-channel" title={label} {...semantics}>
      {reduced ? <span className="quantum-reading" style={{ color: ink }}>{reading}</span> : (
        <svg viewBox="0 0 68 39" aria-hidden="true">
          {face}
          {level !== null && (
            <path d="M34 35V7" stroke={ink} strokeWidth="2" strokeLinecap="round" transform={`rotate(${Math.round(level * 60)} 34 33)`} />
          )}
          <circle cx="34" cy="33" r="3.4" fill="var(--wave-bg)" stroke="currentColor" />
          <circle cx="34" cy="33" r="1.5" fill={level === null ? 'currentColor' : ink} />
        </svg>
      )}
      <span className="quantum-name">{tr(symbol)}</span>
    </div>
  );
});

const graticule = (
  <g fill="none" stroke="currentColor" strokeWidth=".8">
    <path d="M18 8H342M18 17H342M18 35H342M18 44H342" opacity=".22" />
    <path d={channels.map((_, i) => `M${18 + i * 36} 4V48`).join('')} opacity=".3" />
    <path d="M18 26H342" strokeDasharray="3 3" opacity=".7" />
    <path d="M6 8h6M9 5v6M6 44h6M348 8h6m-6 18h6m-6 18h6" strokeWidth="1.3" />
  </g>
);

function Trace({ levels, activeCount }: { levels: number[]; activeCount: number }) {
  const y = levels.slice(0, activeCount).map(level => 26 - level * 18);
  // Only connect measured samples. Inactive channels have no signal.
  let line = y.length ? `M18 ${y[0]}` : '';
  for (let i = 1; i < y.length; i++) {
    const x = 18 + 36 * i;
    const a = y[i - 1] + (y[i] - (y[i - 2] ?? y[i - 1])) / 6;
    const b = y[i] - ((y[i + 1] ?? y[i]) - y[i - 1]) / 6;
    line += `C${x - 24} ${a.toFixed(2)} ${x - 12} ${b.toFixed(2)} ${x} ${y[i]}`;
  }
  return (
    <svg className="quantum-trace" viewBox="0 0 360 52" fill="none" aria-hidden="true">
      {graticule}
      <path d={line} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      {channels.map(([, , ink], i) => i < activeCount && (
        <circle key={i} cx={18 + 36 * i} cy={y[i]} r="3.2" fill={ink} stroke="var(--wave-bg)" />
      ))}
    </svg>
  );
}

export const QuantumInstrument = memo(function QuantumInstrument({ chips, activeCount, reduced }: {
  chips: readonly number[];
  activeCount: number;
  reduced: boolean;
}) {
  const levels = channels.map((_, i) => i < activeCount ? Math.round(Math.max(-1, Math.min(1, chips[i])) * 100) / 100 : 0);
  return (
    <div className="quantum-instrument">
      <div className="quantum-channels">
        {levels.map((level, i) => <Channel key={i} index={i} level={i < activeCount ? level : null} reduced={reduced} />)}
      </div>
      {!reduced && <Trace levels={levels} activeCount={activeCount} />}
    </div>
  );
});
