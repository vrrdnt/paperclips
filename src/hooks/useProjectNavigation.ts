import { useLayoutEffect, useRef, type FocusEvent, type KeyboardEvent } from 'react';

function focusProject(row: Element | null) {
  if (!(row instanceof HTMLElement)) return;
  (row.querySelector<HTMLButtonElement>('button:enabled') ?? row).focus({ preventScroll: true });
}

interface Cursor {
  target: HTMLElement;
  row: HTMLElement;
  index: number;
}

/** Keep a keyboard reader in the list when a purchase removes a row or
 * a price change disables the focused button. Pointer users keep native focus. */
export function useProjectNavigation() {
  const list = useRef<HTMLDivElement>(null);
  const cursor = useRef<Cursor | null>(null);

  function remember(target: HTMLElement) {
    const row = target.closest<HTMLElement>('.project-reveal, .empty-state');
    cursor.current = row && list.current && target.matches(':focus-visible')
      ? { target, row, index: Array.from(list.current.children).indexOf(row) }
      : null;
  }

  useLayoutEffect(() => {
    const last = cursor.current;
    if (!last || !list.current) return;
    const { target, row, index } = last;
    if (target.isConnected && !(target instanceof HTMLButtonElement && target.disabled)) return;
    cursor.current = null;
    if (document.activeElement !== document.body && document.activeElement !== target) return;
    if (list.current.closest('[hidden], [inert]') || document.querySelector('dialog[open]')) return;
    const rows = list.current.children;
    focusProject(row.isConnected ? row : rows.item(Math.min(index, rows.length - 1)));
  });

  function onBlurCapture(event: FocusEvent<HTMLDivElement>) {
    const previous = cursor.current;
    if (!previous) return;
    if (event.relatedTarget) cursor.current = null;
    // Chromium can dispatch blur partway through removing the button.
    // Allow the same commit to hand off focus before clearing a plain blur.
    else queueMicrotask(() => { if (cursor.current === previous) cursor.current = null; });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!(event.target instanceof HTMLElement) || event.defaultPrevented) return;
    const row = event.target.closest('.project-reveal');
    if (!row) return;
    if (event.key === 'Enter' || event.key === ' ') {
      // A held Enter must not buy a second project as the first disappears.
      if (event.repeat) event.preventDefault();
      else remember(event.target);
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    let next: Element | null;
    switch (event.key) {
      case 'ArrowUp': next = row.previousElementSibling; break;
      case 'ArrowDown': next = row.nextElementSibling; break;
      case 'Home': next = event.currentTarget.firstElementChild; break;
      case 'End': next = event.currentTarget.lastElementChild; break;
      default: return;
    }
    event.preventDefault();
    focusProject(next);
  }

  return {
    ref: list,
    onFocusCapture: (event: FocusEvent<HTMLDivElement>) => remember(event.target),
    onPointerDownCapture: () => { cursor.current = null; },
    onBlurCapture,
    onKeyDown,
  };
}
