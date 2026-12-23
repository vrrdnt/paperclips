import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const shell = [
  '/privacy.html', '/privacy.zh-Hans.html', '/privacy.css',
  '/manifest.webmanifest', '/favicon.svg',
  '/icons/apple-touch-icon.png', '/icons/icon-192.png', '/icons/icon-512.png',
  '/icons/maskable-icon-512.png',
];

function checksum(contents: string | Uint8Array) {
  return 'sha256-' + createHash('sha256').update(contents).digest('base64');
}

/** Give each distinct shell its own installation so interrupted upgrades can
 * never overwrite the previous working copy. Only include public app files.
 */
export function offlineWorker(): Plugin {
  return {
    name: 'paperclips-offline-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const document = bundle['index.html'];
        const entry = Object.values(bundle).find(item => item.type === 'chunk' && item.isEntry);
        if (document?.type !== 'asset' || !entry) this.error('Missing game document or entry bundle');
        const assets = Object.keys(bundle).filter(path => path.startsWith('assets/') && !path.endsWith('.map'))
          .sort().map(path => '/' + path);
        const html = typeof document.source === 'string' ? document.source : new TextDecoder().decode(document.source);
        const styles = assets.filter(path => path.endsWith('.css') && html.includes(`href="${path}"`));
        const integrity: Record<string, string> = {};
        for (const path of assets) {
          const item = bundle[path.slice(1)];
          integrity[path] = checksum(item.type === 'chunk' ? item.code : item.source);
        }
        const worker = readFileSync(resolve('src/service-worker.js'), 'utf8');
        const files = ['/', ...shell, ...assets];
        const hash = createHash('sha256').update(worker).update(document.source);
        for (const path of shell) {
          const contents = readFileSync(resolve('public', path.slice(1)));
          // Hosting platforms can insert markup into documents.
          if (path.endsWith('.html')) hash.update(contents);
          else integrity[path] = checksum(contents);
        }
        hash.update(JSON.stringify({ files, integrity }));
        const manifest = { id: hash.digest('hex').slice(0, 20), entry: '/' + entry.fileName, styles, files, integrity };
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: `self.paperclipsBuild = ${JSON.stringify(manifest)};\n${worker}`,
        });
      },
    },
  };
}
