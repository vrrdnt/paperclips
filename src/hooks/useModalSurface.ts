import { useLayoutEffect, useRef } from 'react';

/** Modal placement and focus are independent of the optional Back entry. */
export function useModalSurface(kind: 'dialog' | 'progress') {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    // In StrictMode the trial close can leave focus on the dialog itself
    // while its opener is inert. Save the original control once per mount.
    opener.current ??= document.activeElement as HTMLElement | null;
    const trigger = opener.current;
    dialog.showModal();
    const viewport = window.visualViewport;
    const resize = () => {
      dialog.style.setProperty('--viewport-height', `${viewport?.height ?? window.innerHeight}px`);
      dialog.style.setProperty('--viewport-top', `${viewport?.offsetTop ?? 0}px`);
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      dialog.close();
      // React may still be removing inert or installing the next layout.
      // Respect native restoration and any newer choice of focus.
      queueMicrotask(() => {
        if (dialog.open || document.activeElement !== document.body) return;
        // A cold start has no opener. Back may also have closed the
        // underlying dialog, or the completed batch disabled a button.
        if (kind === 'progress' && (!trigger || trigger === document.body)) return;
        if (trigger?.isConnected && trigger !== document.body) trigger.focus({ preventScroll: true });
        // A responsive layout may have remounted the same control in a
        // different column. Scroll its replacement into view on return.
        else if (trigger?.id) document.getElementById(trigger.id)?.focus();
        // A close-up may no longer fit after rotation. Return to its
        // enclosing drawing if the exact control is gone.
        if (document.activeElement === document.body && trigger?.dataset.focusFallback) {
          document.getElementById(trigger.dataset.focusFallback)?.focus();
        }
        if (document.activeElement === document.body) {
          document.querySelector<HTMLElement>('[data-header-actions]')?.focus({ preventScroll: true });
        }
      });
    };
  }, [kind]);
  return ref;
}
