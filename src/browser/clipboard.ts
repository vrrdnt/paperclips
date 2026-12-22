export async function copyText(text: string, current: () => boolean): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* Fall back for embedded browsers without Clipboard API access. */ }
  // Another dialog or a newer export can take over during the permission
  // prompt. Never steal its selection or copy the older save over the new one.
  if (!current()) return false;
  const previous = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.position = 'fixed';
  field.style.top = '-1000px';
  // A modal makes the rest of the document inert, including fallback inputs.
  (previous?.closest('dialog[open]') ?? document.body).appendChild(field);
  try {
    field.select();
    return document.execCommand('copy');
  } catch { return false; }
  finally {
    field.remove();
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
  }
}
