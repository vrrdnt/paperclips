import { useLayoutEffect, useRef, type FocusEvent, type KeyboardEvent } from 'react';

type Remember = (target: HTMLElement, group: HTMLDivElement) => (() => void) | undefined;

function groupFallback(target: HTMLElement, group: HTMLDivElement) {
  if (target === group) return;
  return () => {
    // WebKit can focus an ancestor with tabindex="-1" when a child button
    // is tapped. Make the group focusable only during a keyboard handoff.
    group.tabIndex = -1;
    group.addEventListener('blur', () => group.removeAttribute('tabindex'), { once: true });
    group.focus({ preventScroll: true });
  };
}

/** Record a fallback while the focused control is still in the DOM. Use it
 * only when an update removes or disables that control during keyboard use. */
export function useKeyboardRecovery(fallback: Remember = groupFallback) {
  const group = useRef<HTMLDivElement>(null);
  const cursor = useRef<{ target: HTMLElement; restore: () => void } | null>(null);

  function remember(target: HTMLElement, activation = false) {
    const restore = group.current && (activation || target.matches(':focus-visible')) && fallback(target, group.current);
    cursor.current = restore ? { target, restore } : null;
  }

  useLayoutEffect(() => {
    const last = cursor.current;
    if (!last || !group.current) return;
    const { target, restore } = last;
    if (target.isConnected && !(target instanceof HTMLButtonElement && target.disabled)) return;
    cursor.current = null;
    if (document.activeElement !== document.body && document.activeElement !== target) return;
    const modal = document.querySelector('dialog[open]');
    if (group.current.closest('[hidden], [inert]') || (modal && !modal.contains(group.current))) return;
    restore();
  });

  function onBlurCapture(event: FocusEvent<HTMLDivElement>) {
    const previous = cursor.current;
    if (!previous) return;
    if (event.relatedTarget) cursor.current = null;
    // Chromium can dispatch blur partway through removing the button.
    // Allow the same commit to hand off focus before clearing a plain blur.
    else queueMicrotask(() => { if (cursor.current === previous) cursor.current = null; });
  }

  function onKeyDownCapture(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.repeat || !(event.target instanceof HTMLElement)) return;
    // Enter and Space are keyboard activations even in browsers that
    // retain pointer-style focus after the user changes input methods.
    if (event.key === 'Enter' || event.key === ' ') remember(event.target, true);
  }

  return {
    ref: group,
    onFocusCapture: (event: FocusEvent<HTMLDivElement>) => remember(event.target),
    onPointerDownCapture: () => { cursor.current = null; },
    onBlurCapture,
    onKeyDownCapture,
  };
}
