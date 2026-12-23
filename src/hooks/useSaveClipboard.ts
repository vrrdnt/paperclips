import { useCallback, useLayoutEffect, useRef } from 'react';
import { copyText } from '../browser/clipboard';

/** A late permission response belongs to the control and save that requested it. */
export function useSaveClipboard() {
  const revision = useRef(0);
  const cancel = useCallback(() => { revision.current++; }, []);

  useLayoutEffect(() => {
    window.addEventListener('pagehide', cancel);
    return () => {
      cancel();
      window.removeEventListener('pagehide', cancel);
    };
  }, [cancel]);

  async function copy(encoded: string) {
    const request = ++revision.current;
    const trigger = document.activeElement;
    const current = () => request === revision.current && trigger === document.activeElement;
    const copied = await copyText(encoded, current);
    if (!current()) return 'cancelled';
    return copied ? 'copied' : 'blocked';
  }

  return { copy, cancel };
}
