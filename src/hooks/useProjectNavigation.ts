import type { KeyboardEvent } from 'react';
import { useKeyboardRecovery } from './useKeyboardRecovery';

function focusProject(row: Element | null) {
  if (!(row instanceof HTMLElement)) return;
  (row.querySelector<HTMLButtonElement>('button:enabled') ?? row).focus({ preventScroll: true });
}

function rememberProject(target: HTMLElement, list: HTMLDivElement) {
  const row = target.closest<HTMLElement>('.project-reveal, .empty-state');
  if (!row) return;
  const index = Array.from(list.children).indexOf(row);
  return () => {
    const rows = list.children;
    focusProject(row.isConnected ? row : rows.item(Math.min(index, rows.length - 1)));
  };
}

export function useProjectNavigation() {
  const recovery = useKeyboardRecovery(rememberProject);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!(event.target instanceof HTMLElement) || event.defaultPrevented) return;
    const row = event.target.closest('.project-reveal');
    if (!row) return;
    if (event.key === 'Enter' || event.key === ' ') {
      // A held Enter must not buy a second project as the first disappears.
      if (event.repeat) event.preventDefault();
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

  return { ...recovery, onKeyDown };
}
