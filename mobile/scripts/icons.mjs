// Regenerates app icons and launch artwork from brand/mark.svg.
import { at, C, mark, renderer } from './render.mjs';

const r = await renderer();
const ios = at('ios/App/App/Assets.xcassets');
const res = at('android/app/src/main/res');
const full = mark({ bg: C.bg });

await r.shot(`${ios}/AppIcon.appiconset/icon.png`, 1024, 1024, full);
await r.shot(`${ios}/Splash.imageset/splash.png`, 360, 360, mark({ scale: 0.9 }), { alpha: true });

const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(DENSITY)) {
  const dir = `${res}/mipmap-${d}`;
  // Adaptive layers are 108dp with a 66dp safe zone.
  await r.shot(`${dir}/ic_launcher_foreground.png`, 108 * k, 108 * k, mark({ scale: 0.5 }), { alpha: true });
  await r.shot(`${dir}/ic_launcher_monochrome.png`, 108 * k, 108 * k, mark({ scale: 0.5, circle: '', ink: '#000' }), {
    alpha: true,
  });
}

await r.shot(at('store/icon-1024.png'), 1024, 1024, full);
await r.shot(at('store/icon-512.png'), 512, 512, full, { channels: 4 });
await r.close();
