import { memo, useLayoutEffect, useRef, useState } from 'react';
import { localizedCompact, localizedScientific, tr } from '../../i18n';
import { useLocale } from '../../i18n/react';

export const ClipTotal = memo(function ClipTotal({ clips }: { clips: number }) {
  useLocale();
  const box = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const [short, setShort] = useState(false);
  const amount = localizedCompact(clips);
  const unit = clips === 1 ? tr('gameHeader.clip') : tr('gameHeader.clips2');
  const label = tr('gameHeader.clips', { clips: amount, unit });

  // Keep the full reading at its natural width, even when abbreviated.
  // React only needs to know when it crosses the available space. Font
  // changes and newly unlocked header actions can move that boundary too.
  useLayoutEffect(() => {
    let space = Infinity;
    let needed = 0;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        if (entry.target === box.current) space = entry.contentRect.width;
        else needed = entry.contentRect.width;
      }
      setShort(needed > space);
    });
    observer.observe(box.current!);
    observer.observe(number.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="header-clip-count" role="group" aria-label={label} title={label}>
      <span ref={number} aria-hidden="true" className={short ? 'header-clip-measure' : 'header-clip-number'}>{amount}</span>
      {short && <span className="header-clip-number" aria-hidden="true">{localizedScientific(clips)}</span>}
      <span className="header-clip-unit" aria-hidden="true">{unit}</span>
    </div>
  );
});
