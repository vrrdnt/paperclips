// Check the file size before reading the entire text into browser memory.
// This limit applies only to the file picker. Existing clipboard saves still work.
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;

/** True means the click was dispatched. The browser can still cancel a download. */
export function downloadBackup(encoded: string): boolean {
  const link = document.createElement('a');
  if (!('download' in link)) return false;
  let url: string | undefined;
  try {
    const file = new Blob([encoded], { type: 'text/plain;charset=utf-8' });
    url = URL.createObjectURL(file);
    link.href = url;
    link.download = `paperclips-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
    document.body.appendChild(link);
    link.click();
    return true;
  } catch {
    return false;
  } finally {
    link.remove();
    // Allow the browser to start the download before releasing the URL.
    if (url) window.setTimeout(URL.revokeObjectURL, 30_000, url);
  }
}
