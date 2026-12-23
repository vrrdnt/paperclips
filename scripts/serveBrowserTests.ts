import { posix, resolve } from 'node:path';
import { build, createServer } from 'vite';

// The mode name alone would remove development controls in a Vite build.
process.env.NODE_ENV = 'development';
const mode = 'browser-test';
const outDir = 'node_modules/.cache/paperclips-browser';
// Playwright imports these modules by URL. Bundle their dependencies once
// per suite, sharing one game, display store and locale with the main entry.
const entries = [
  'src/main.tsx', 'src/browser/density.ts', 'src/game/actions.ts', 'src/game/artifacts.ts',
  'src/game/loop.ts', 'src/game/runtime.ts', 'src/game/saveCodec.ts', 'src/i18n/index.ts',
  'src/store/useGameStore.ts',
];
await build({
  mode,
  logLevel: 'warn',
  build: {
    outDir, emptyOutDir: false, copyPublicDir: false, minify: false,
    rolldownOptions: {
      input: Object.fromEntries(entries.map(name => [name, name])),
      // Leave main.tsx's style imports with the dev server. Its injection
      // and font loading behavior are part of the visual tests.
      external: /\.css$/,
      makeAbsoluteExternalsRelative: false,
      preserveEntrySignatures: 'strict',
      output: {
        paths: id => posix.join('/src', id),
        entryFileNames: '[name].js',
        chunkFileNames: 'assets/[name].js',
        codeSplitting: { groups: [{ name: 'shared', minShareCount: 2 }] },
      },
    },
  },
});
const alias = Object.fromEntries(entries.map(name => ['/' + name, resolve(outDir, name + '.js')]));
const server = await createServer({
  mode,
  resolve: { alias },
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1', port: 5173, strictPort: true, hmr: false, watch: null },
});
await server.listen();
