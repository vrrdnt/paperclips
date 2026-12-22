import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const shell = [
  '/privacy.html', '/manifest.webmanifest', '/favicon.svg',
  '/icons/apple-touch-icon.png', '/icons/icon-192.png', '/icons/icon-512.png',
  '/icons/maskable-icon-512.png',
];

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
        const worker = readFileSync(resolve('src/service-worker.js'), 'utf8');
        const files = ['/', ...shell, ...assets];
        const hash = createHash('sha256').update(worker).update(document.source).update(JSON.stringify(files));
        for (const path of shell) hash.update(readFileSync(resolve('public', path.slice(1))));
        const manifest = { id: hash.digest('hex').slice(0, 20), entry: '/' + entry.fileName, files };
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: `self.paperclipsBuild = ${JSON.stringify(manifest)};\n${worker}`,
        });
      },
    },
  };
}
