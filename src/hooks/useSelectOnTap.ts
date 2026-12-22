import { useRef, type PointerEvent } from 'react';

type InputPointer = PointerEvent<HTMLInputElement>;

// Select the current amount on the first deliberate tap. Leave subsequent
// caret placement to the keyboard and let a vertical swipe scroll the page.
export function useSelectOnTap() {
  const tap = useRef<{ id: number; x: number; y: number } | null>(null);

  function onPointerDown(event: InputPointer) {
    if (!event.isPrimary || event.button !== 0 || event.pointerType === 'mouse') return;
    if (document.activeElement === event.currentTarget) return;
    tap.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.preventDefault();
  }

  function cancel(event: InputPointer) {
    if (tap.current?.id === event.pointerId) tap.current = null;
  }

  function onPointerMove(event: InputPointer) {
    const start = tap.current;
    if (start?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) cancel(event);
  }

  function onPointerUp(event: InputPointer) {
    onPointerMove(event);
    if (tap.current?.id !== event.pointerId) return;
    cancel(event);
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.select();
  }

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: cancel, onLostPointerCapture: cancel };
}
