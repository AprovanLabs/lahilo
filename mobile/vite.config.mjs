// Builds the shared web app for the native shells without changing shared code.
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const root = at('..');
const webDevice = at('../src/app/device.ts');
const mobileDevice = at('./src/device.ts');
const mobileEntry = at('./src/main.ts');

// Wording that only makes sense on the web. Missing phrases are ignored.
const COPY = [
  ['This browser doesn’t support reading aloud.', 'No text-to-speech voices are available on this device.'],
  ['available in this browser.', 'available on this device.'],
  ['AI assistance is off on this server.', 'AI assistance is off in the app.'],
  ['AI assistance isn’t available right now.', 'AI assistance is off in the app.'],
  ['Everything is stored in this browser.', 'Everything is stored on this device.'],
  ['imported texts from this browser.', 'imported texts from this device.'],
  ['Your browser storage is full.', 'Your device storage is full.'],
  [
    'Automatic on-device translation needs a browser with built-in translation, such as recent desktop Chrome.',
    'Automatic translation isn’t available in the app. Paste a translation or continue without one.',
  ],
];

const mobile = {
  name: 'lahilo-mobile',
  enforce: 'pre',
  async resolveId(source, importer, opts) {
    if (!importer || importer === mobileDevice || !/(^|\/)device(\.ts)?$/.test(source)) return null;
    const hit = await this.resolve(source, importer, { ...opts, skipSelf: true });
    return hit?.id === webDevice ? mobileDevice : null;
  },
  transform(code, id) {
    if (!id.startsWith(`${root}/src/`) && !id.startsWith(`${root}src/`)) return null;
    let out = code;
    for (const [from, to] of COPY) out = out.replaceAll(from, to);
    return out === code ? null : { code: out, map: null };
  },
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html
        .replace('/src/main.tsx', `/@fs${mobileEntry}`)
        .replace(/<link rel="manifest"[^>]*>/, '')
        .replace('viewport-fit=cover', 'viewport-fit=cover, maximum-scale=1, user-scalable=no'),
  },
  generateBundle(_, bundle) {
    const ids = Object.values(bundle).flatMap((c) => (c.type === 'chunk' ? Object.keys(c.modules) : []));
    if (!ids.includes(mobileDevice)) this.error('The native device bridge was not bundled.');
  },
};

export default defineConfig({
  root,
  configFile: false,
  // Everything ships inside the app, so there is no server to ask.
  define: { 'import.meta.env.VITE_LAHILO_STATIC': JSON.stringify('1') },
  plugins: [mobile, react()],
  build: { outDir: at('./www'), emptyOutDir: true, chunkSizeWarningLimit: 800, target: ['safari16', 'chrome100'] },
});
