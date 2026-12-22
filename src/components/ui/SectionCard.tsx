import React from 'react';
import { tr } from '../../i18n';
import type { MessageKey } from '../../i18n/message';
import { useLocale } from '../../i18n/react';
import { useRevealHighlight } from './useRevealHighlight';

interface Props extends React.HTMLAttributes<HTMLDivElement> {
  titleKey: MessageKey;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SectionCard({
  titleKey,
  icon,
  children,
  className = '',
  onMouseEnter,
  onPointerDown,
  onFocusCapture,
  ...rest
}: Props) {
  useLocale();
  const title = tr(titleKey);
  // Changing languages must not make a familiar panel appear new.
  const { isHighlighted, acknowledgeReveal } = useRevealHighlight(titleKey);
  const cls = [
    'section-card',
    isHighlighted ? 'is-reveal-highlighted' : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <div
      className={cls}
      data-reveal-id={`panel:${title}`}
      onMouseEnter={e => { acknowledgeReveal(); onMouseEnter?.(e); }}
      onPointerDown={e => { acknowledgeReveal(); onPointerDown?.(e); }}
      onFocusCapture={e => { acknowledgeReveal(); onFocusCapture?.(e); }}
      {...rest}
    >
      <h2 className="section-title">
        {icon}
        {title}
      </h2>
      {children}
    </div>
  );
}
