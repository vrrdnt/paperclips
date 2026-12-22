// Check the file size before reading the entire text into browser memory.
// This limit applies only to the file picker. Existing clipboard saves still work.
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;

export function downloadBackup(encoded: string) {
  const file = new Blob([encoded], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `paperclips-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
  document.body.appendChild(link);
  try { link.click(); }
  finally {
    link.remove();
    // Allow the browser to start the download before releasing the URL.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}
