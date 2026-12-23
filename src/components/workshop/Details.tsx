import { memo } from 'react';
import { ChevronRight } from 'lucide-react';
import { localizedUtilization, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';
import { rateText } from './rateText';

interface Props {
  source: string;
  fill: number;
  capacity: number | null;
  onInspect: (button: HTMLButtonElement, view: 'wire' | 'drive') => void;
}

// Both lenses look into the same drawing. A stroke, an empty reel or a
// new motor changes the enlarged view without a second animation clock.
export const Details = memo(function Details({ source, fill, capacity, onInspect }: Props) {
  useLocale();
  const motor = capacity !== null;
  function detail(view: 'wire' | 'drive', crop: string, label: string, value: string, action: string) {
    const id = 'inspect-' + view;
    return <button type="button" id={id} className="workshop-detail" data-focus-fallback="inspect-machine"
      aria-haspopup="dialog" aria-label={action} aria-describedby={id + '-reading'}
      onClick={event => onInspect(event.currentTarget, view)}>
      <svg viewBox={crop} aria-hidden="true" stroke="var(--cut)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <use href={'#' + source} />
      </svg>
      <span className="detail-caption">
        <span id={id + '-reading'}>
          <span>{label}</span>
          <strong>{value}</strong>
        </span>
        <span className="detail-action">{action}<ChevronRight size={14} aria-hidden="true" /></span>
      </span>
    </button>;
  }
  return <div className="workshop-details">
    {detail('wire', '152 133 132 132', tr('workshop.feedLabel'),
      fill ? tr('workshop.full', { percent: localizedUtilization(fill, 1) }) : tr('workshop.noWire'),
      tr('workshop.inspectWire'))}
    {detail('drive', motor ? '273 63 130 130' : '245 178 145 145', tr(motor ? 'workshop.motor' : 'workshop.crank'),
      motor ? rateText(capacity) : tr('workshop.stroke'), tr('workshop.inspectDrive'))}
  </div>;
});
