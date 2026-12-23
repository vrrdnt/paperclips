import React, { useCallback, useContext, useLayoutEffect, useRef } from 'react';
import { PanelVisibility } from './PanelVisibility';
import { subscribeDensity } from '../../browser/density';

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'danger' | 'success';
  full?: boolean;
  holdRepeat?: boolean;
  holdDelayMs?: number;
  holdIntervalMs?: number;
  children: React.ReactNode;
}

interface Hold {
  id: number;
  // Keep the latest coordinates even under pointer capture.
  track: (x: number, y: number) => boolean;
  eligible: () => boolean;
  dispose: () => void;
}

const DEFAULT_HOLD_DELAY_MS = 500;
const DEFAULT_HOLD_INTERVAL_MS = 500;

export function Btn({
  variant = 'default',
  full,
  holdRepeat = false,
  holdDelayMs = DEFAULT_HOLD_DELAY_MS,
  holdIntervalMs = DEFAULT_HOLD_INTERVAL_MS,
  children,
  className = '',
  disabled,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onPointerLeave,
  onPointerMove,
  ...rest
}: Props) {
  const visible = useContext(PanelVisibility);
  const cls = [
    'btn',
    variant !== 'default' ? `btn-${variant}` : '',
    full ? 'btn-full' : '',
    className,
  ].filter(Boolean).join(' ');

  const hold = useRef<Hold | null>(null);
  const suppressClick = useRef(false);
  const repeating = useRef(false);
  const canRepeat = holdRepeat && visible && !disabled && !!onClick;

  const stop = useCallback((canceled: boolean) => {
    const current = hold.current;
    if (!current) return;
    hold.current = null;
    current.dispose();
    if (canceled) suppressClick.current = true;
  }, []);

  useLayoutEffect(() => {
    if (!canRepeat) stop(true);
    return () => stop(true);
  }, [canRepeat, stop]);

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    onPointerDown?.(e);
    if (e.defaultPrevented || !e.isPrimary || e.button !== 0) return;
    stop(true);
    suppressClick.current = false;
    if (!canRepeat) return;

    const button = e.currentTarget;
    try {
      button.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events and already released pointers may lack capture.
    }

    // Only a held button needs global cancellation listeners. Release them
    // together if the page, panel or target moves beneath the pointer.
    const controller = new AbortController();
    const { signal } = controller;
    const cancel = () => stop(true);
    const origin = button.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    let x = startX;
    let y = startY;
    const hits = () => button.contains(document.elementFromPoint(x, y));
    // Browser touch targeting can adjust an imprecise tap. Keep that
    // allowance only if it was needed when the pointer first went down.
    const direct = hits();
    const track = (nextX: number, nextY: number) => {
      x = nextX;
      y = nextY;
      if (touch) return Math.hypot(x - startX, y - startY) <= 10;
      const rect = button.getBoundingClientRect();
      return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
    };
    const moved = () => {
      const bounds = button.getBoundingClientRect();
      return !bounds.width || !bounds.height ||
        Math.hypot(bounds.x - origin.x, bounds.y - origin.y) > 10;
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') cancel();
    }, { signal });
    document.addEventListener('freeze', cancel, { signal });
    // A queued scroll event can predate pointerdown. Cancel only if the
    // button has actually shifted since the start of this press.
    document.addEventListener('scroll', () => { if (moved()) cancel(); }, { signal, capture: true });
    window.addEventListener('pagehide', cancel, { signal });
    window.addEventListener('blur', cancel, { signal });
    const unsubscribe = subscribeDensity(cancel);

    // Layout can change between pointerdown and pointerup without a
    // scroll or pointermove event. Check both the short tap and repeats.
    const eligible = () => document.visibilityState === 'visible' && !button.disabled &&
      !button.closest('[inert]') && !moved() && (!direct || hits()) &&
      (!document.querySelector('dialog[open]') || !!button.closest('dialog[open]'));
    const fire = () => {
      if (!eligible()) {
        cancel();
        return;
      }
      suppressClick.current = true;
      repeating.current = true;
      try { button.click(); } finally { repeating.current = false; }
    };
    const delay = touch ? Math.max(holdDelayMs, 650) : holdDelayMs;
    let interval: number | undefined;
    const timer = window.setTimeout(() => {
      interval = window.setInterval(fire, holdIntervalMs);
      fire();
    }, delay);
    hold.current = {
      id: e.pointerId, track, eligible,
      dispose() {
        window.clearTimeout(timer);
        window.clearInterval(interval);
        controller.abort();
        unsubscribe();
      },
    };
  }

  function handlePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    onPointerUp?.(e);
    const current = hold.current;
    if (current?.id !== e.pointerId) return;
    stop(!current.track(e.clientX, e.clientY) || !current.eligible());
  }

  function cancelPointer(e: React.PointerEvent<HTMLButtonElement>) {
    // Lost capture normally follows pointerup. Do not undo click suppression
    // or cancel another finger's active press.
    if (hold.current?.id === e.pointerId) stop(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    onPointerMove?.(e);
    const current = hold.current;
    if (current?.id === e.pointerId && !current.track(e.clientX, e.clientY)) stop(true);
  }

  function handleClick(e: React.MouseEvent<HTMLButtonElement>) {
    // The browser's release click belongs to the hold. Keyboard and assistive
    // activations work independently and leave the pending release blocked.
    if (suppressClick.current && !repeating.current && !(e.isTrusted && e.detail === 0)) {
      suppressClick.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    onClick?.(e);
  }

  return (
    <button
      type="button"
      className={cls}
      disabled={disabled}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={e => { onPointerCancel?.(e); cancelPointer(e); }}
      onLostPointerCapture={e => { onLostPointerCapture?.(e); cancelPointer(e); }}
      onPointerLeave={e => { onPointerLeave?.(e); if (e.pointerType === 'mouse') cancelPointer(e); }}
      onPointerMove={handlePointerMove}
      {...rest}
    >
      {children}
    </button>
  );
}
