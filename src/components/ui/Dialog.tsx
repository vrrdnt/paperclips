import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

let nextDialog = 0;

/** Native focus containment plus a same-page Back entry for browser/TWA overlays. */
export function Dialog({ title, onClose, children, className = '' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  useLayoutEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // A dialog can mount after a clipboard permission prompt. On asynchronous
  // renders, layout microtasks can run before StrictMode's trial cleanup.
  // Wait for passive effects so only the lasting mount adds a Back entry.
  useEffect(() => {
    const marker = `${performance.timeOrigin}-${++nextDialog}`;
    let disposed = false;
    let pushed = false;
    queueMicrotask(() => {
      if (disposed) return;
      try {
        history.pushState({ ...history.state, paperclipsOverlay: marker }, '');
        pushed = true;
      } catch { /* Restricted webviews still support Escape and Close. */ }
    });
    const back = () => {
      if (!pushed || history.state?.paperclipsOverlay === marker) return;
      pushed = false;
      closeRef.current();
    };
    window.addEventListener('popstate', back);
    return () => {
      disposed = true;
      window.removeEventListener('popstate', back);
      if (pushed && history.state?.paperclipsOverlay === marker) {
        try { history.back(); } catch { /* History access can change while open. */ }
      }
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    dialog.showModal();
    root.style.overflow = 'hidden';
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
      root.style.overflow = previousOverflow;
      const target = trigger?.isConnected && trigger !== document.body
        ? trigger : document.querySelector<HTMLElement>('[data-header-actions]');
      target?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog ref={ref} className={`game-dialog ${className}`} aria-label={title}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      } }}>
      {children}
    </dialog>
  );
}
