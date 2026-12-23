import { useId, useRef, useState, useSyncExternalStore } from 'react';
import { parsePrice } from '../../browser/numericInput';
import { useSelectOnTap } from '../../hooks/useSelectOnTap';
import { tr } from '../../i18n';
import { useLocale } from '../../i18n/react';

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onInput: (v: number) => void;
  className: string;
  fill?: boolean;
  'aria-label': string;
  'aria-valuetext': string;
  'aria-describedby'?: string;
}

// Commands publish their own frame synchronously. Reading the accepted value
// keeps keyboard, canceled drags and changes made by other controls in sync.
export function Slider({ value, min, max, step = 1, onInput, fill, ...rest }: SliderProps) {
  // A range focused after a tap can still miss :focus-visible on the first
  // arrow press in Firefox. Keep the keyboard ring until blur or a new drag.
  const [keyboard, setKeyboard] = useState(false);
  const clamped = Math.min(max, Math.max(min, value));
  const pct = max > min ? 100 * (clamped - min) / (max - min) : 0;
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={clamped}
      data-keyboard={keyboard || undefined}
      onKeyDown={() => setKeyboard(true)}
      onPointerDown={() => setKeyboard(false)}
      onBlur={() => setKeyboard(false)}
      onChange={event => onInput(event.currentTarget.valueAsNumber)}
      style={fill ? {
        background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${pct}%, var(--panel2) ${pct}%, var(--panel2) 100%)`,
      } : undefined}
      {...rest}
    />
  );
}

function touchAvailable() {
  return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

function subscribePointer(update: () => void) {
  const media = window.matchMedia('(pointer: coarse)');
  media.addEventListener('change', update);
  return () => media.removeEventListener('change', update);
}

export function PriceSlider(props: SliderProps) {
  const touch = useSyncExternalStore(subscribePointer, touchAvailable);
  if (!touch) return <Slider {...props} />;
  return <PriceInput value={props.value} label={props['aria-label']} onCommit={props.onInput}
    description={props['aria-describedby']} />;
}

function PriceInput({ value, label, onCommit, description }: {
  value: number; label: string; onCommit: (price: number) => void; description?: string;
}) {
  useLocale();
  const [draft, setDraft] = useState<string | null>(null);
  const selectOnTap = useSelectOnTap();
  const cancel = useRef(false);
  const helpId = useId();
  const parsed = draft === null ? null : parsePrice(draft);
  const invalid = !!draft?.trim() && parsed === null;

  // Sales continue at the current price while the player types. Intermediate
  // keystrokes (especially the leading zero) must not set a temporary price.
  function finish() {
    if (!cancel.current && parsed !== null && parsed !== value) onCommit(parsed);
    cancel.current = false;
    setDraft(null);
  }

  return (
    <div className="slider-mobile-control">
      <input
        className="slider-mobile-value slider-mobile-value-input"
        type="text"
        inputMode="decimal"
        enterKeyHint="done"
        value={draft ?? value.toFixed(2)}
        aria-label={tr('slider.value', { ariaLabel: label })}
        aria-invalid={invalid}
        aria-describedby={description && !invalid ? `${helpId} ${description}` : helpId}
        onChange={event => setDraft(event.currentTarget.value)}
        onBlur={event => {
          // The return meter temporarily takes focus while commands are
          // blocked. Keep the draft until the player leaves the field.
          if (!event.currentTarget.closest('[inert]')) finish();
        }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
          event.preventDefault();
          cancel.current = event.key === 'Escape';
          event.currentTarget.blur();
        }}
        {...selectOnTap}
      />
      <span id={helpId} className="amount-error" hidden={!invalid}>
        {invalid ? tr('slider.invalidPrice') : tr('slider.priceHelp')}
      </span>
    </div>
  );
}
