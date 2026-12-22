import { memo } from 'react';
import { localizedNumber, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';

function Pylon({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-10 68L-3 33V18L0 9L3 18V33L10 68M-7 52H7M-5 42H5M-3 33H3" />
      <path d="M-9 66L7 52L-5 42L3 33L-3 24L3 18M9 66L-7 52L5 42L-3 33L3 24L-3 18" strokeWidth=".8" />
      <path d="M-12 21H12L3 18H-3ZM-15 31H15L3 27H-3Z" fill="var(--border2)" />
      <path d="M-11 21v3m22 0v-3M-14 31v3m28 0v-3M-12 68h5m14 0h5" strokeWidth="2" />
    </g>
  );
}

function SolarArray({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M17 58v9m-6 0h12m-6 -1 -8 -9m8 9 9 -9" />
      <g transform="matrix(1 0 -.48 1 10 39)">
        <path d="M0 0h36v19H0Z" fill="var(--panel)" />
        <path d="M0 6.5h36M0 13h36M9 0v19M18 0v19M27 0v19" strokeWidth=".8" />
        <path d="M1 1h34" stroke="var(--accent)" strokeWidth="2" />
      </g>
    </g>
  );
}

function Mill({ lit }: { lit: boolean }) {
  return (
    <g>
      <path d="M313 44l1 -26h7l1 26m6 -4 1 -29h7l1 34" fill="var(--border)" />
      <path d="M313 18h9m6 -7h9" strokeWidth="2" />
      <path d="M314 23h7m8 -7h7m-7 6h7" stroke="var(--accent)" strokeWidth="3" />
      <path d="M266 68V44l20 -11v11l20 -11v11l20 -11v35Z" fill="var(--panel)" />
      <path d="M326 33l16 7.5V68h-16Z" fill="var(--border)" />
      <path d="M272 68V56h11v12m-11 -8h11m-11 4h11M331 47l6 3m-6 1 6 3m-6 1 6 3" />
      <path d="M273 50h8m8 0h12m7 0h12m-31 9h12m7 0h12"
        stroke={lit ? 'var(--accent)' : 'var(--border2)'} strokeWidth="4" strokeLinecap="butt" />
      <path d="M295 47v15m19 0V47" stroke="var(--panel)" strokeWidth="2" />
    </g>
  );
}

// Keep the end marks for empty and full. The arrow must follow power flow
// even when the last fraction of a MW-s would round down to zero.
export function chargeSegments(stored: number, capacity: number) {
  if (capacity <= 0) return null;
  if (stored <= 0) return 0;
  if (stored >= capacity) return 5;
  return Math.min(4, Math.max(1, Math.round(5 * stored / capacity)));
}

interface Props {
  production: number;
  demand: number;
  // Five segments. An absent battery is distinct from an empty one.
  charge: number | null;
}

export const PowerGrid = memo(function PowerGrid({ production, demand, charge }: Props) {
  useLocale();
  const net = production - demand;
  const drawing = net < 0 && charge !== null && charge > 0;
  const charging = net > 0 && charge !== null && charge < 5;
  const status = net < 0 ? (drawing ? tr('powerPanel.discharging') : tr('powerPanel.shortfall'))
    : net > 0 ? (charging ? tr('powerPanel.charging') : tr('powerPanel.surplus'))
    : demand > 0 ? tr('powerPanel.balanced') : tr('powerPanel.idle');
  const color = net < 0 ? (drawing ? 'var(--accent)' : 'var(--danger)')
    : net > 0 ? 'var(--success)' : 'var(--text-dim)';

  return (
    <div className="power-grid">
      <svg viewBox="0 0 360 75" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        <path d="M0 43l14 -6 8 2 33 -13 24 10 10 -2 35 13 27 -6 16 4 21 -5 14 5 63 -20 47 16 48 -9V68H0Z"
          stroke="none" fill="currentColor" opacity=".065" />
        <path d="M6 68H354M14 71h38m9 0h11m30 0h20m31 0h47m40 0h15m30 0h55" opacity=".6" />
        <g opacity={production ? 1 : .36}>
          <g transform="translate(30 19)" stroke="var(--accent)">
            <circle r="9" fill="var(--accent)" fillOpacity=".23" />
            <path d="M0 -16v3M0 13v3M-16 0h3m26 0h3M-11 -11l2 2m18 18 2 2M11 -11l-2 2m-18 18 -2 2M-6 2H6M-4 5h8" />
          </g>
          <path d="M54 17h23m-16 -4h23M5 30h9" opacity=".6" />
          <SolarArray x={12} />
          <SolarArray x={55} />
        </g>
        <path d="M86 39Q103 40 112 24M137 34Q182 53 227 34M252 24Q263 37 276 38" opacity=".65" />
        <path d="M134 24Q182 42 230 24" stroke={production ? 'var(--accent)' : 'currentColor'} />
        <Pylon x={123} />
        <Pylon x={241} />
        <g transform="translate(182 57)" opacity={charge === null ? .36 : 1}>
          <path d="M-15 -10v-3h6v3m18 0v-3h6v3M-20 -10h40v20h-40Z" fill="var(--panel)" />
          {[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${-14 + 7 * i} -6v12`} strokeWidth="5" strokeLinecap="butt"
            stroke={i < (charge ?? 0) ? 'var(--success)' : 'var(--border2)'} />)}
          {charging && <path d="M-43 0h16m-5 -4 5 4 -5 4" stroke="var(--success)" strokeWidth="2" />}
          {drawing && <path d="M27 0h16m-5 -4 5 4 -5 4" stroke="var(--accent)" strokeWidth="2" />}
        </g>
        <Mill lit={demand > 0 && (production > 0 || drawing)} />
      </svg>
      <div className="stat-row">
        <span className="stat-label">{status}</span>
        <span className="stat-value" style={{ color }}>{tr('powerPanel.net', {
          power: (net > 0 ? '+' : '') + localizedNumber(net),
        })}</span>
      </div>
    </div>
  );
});
