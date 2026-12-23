import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useForeground, useModalSurface } from '../../hooks/useModalSurface';
import { PanelVisibility } from './PanelVisibility';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

let nextDialog = 0;

/** Escape clears a query before the native dialog handles a second press. */
export function DialogSearch({ className, label, placeholder, value, onChange }: {
  className?: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return <input className={className} type="search" aria-label={label} placeholder={placeholder}
    autoComplete="off" value={value} onChange={event => onChange(event.target.value)}
    onKeyDown={event => {
      if (event.key !== 'Escape' || !value || event.nativeEvent.isComposing) return;
      event.preventDefault();
      onChange('');
    }} />;
}

/** Native focus containment plus a same-page Back entry for browser/TWA overlays. */
export function Dialog({ title, onClose, children, className = '' }: Props) {
  const ref = useModalSurface('dialog');
  const active = useForeground(ref);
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

  return (
    <dialog ref={ref} className={`game-dialog ${className}`} aria-label={title}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      } }}>
      <PanelVisibility.Provider value={active}>{children}</PanelVisibility.Provider>
    </dialog>
  );
}
