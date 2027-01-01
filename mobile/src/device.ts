// Replaces src/app/device.ts in mobile builds. Anything not overridden here keeps the web behavior.
import * as web from '../../src/app/device';
import type { Lang } from '../../src/core/types';
import { isNative, native } from './native';

export * from '../../src/app/device';

const LOCALE: Record<Lang, string> = { es: 'es-ES', en: 'en-US', fr: 'fr-FR' };

let voices: string[] = [];

export async function loadVoices() {
  if (!isNative) return;
  try {
    voices = (await native.voices()).languages;
  } catch {
    voices = [];
  }
}

export const canSpeak = () => (isNative ? voices.length > 0 : web.canSpeak());
export const hasVoice = (lang: Lang) => (isNative ? voices.includes(lang) : web.hasVoice(lang));
export const hasInstalledVoice = (lang: Lang) => (isNative ? voices.includes(lang) : web.hasInstalledVoice(lang));

let run = 0;

export function stopSpeaking() {
  if (!isNative) return web.stopSpeaking();
  run++;
  native.stopSpeaking().catch(() => {});
}

async function say(text: string, lang: Lang, rate: number, id: number) {
  try {
    const { done } = await native.speak({ text, locale: LOCALE[lang], rate });
    return done && id === run;
  } catch {
    return false;
  }
}

export function speak(text: string, lang: Lang, rate = 0.9): Promise<boolean> {
  if (!isNative) return web.speak(text, lang, rate);
  stopSpeaking();
  return say(text, lang, rate, run);
}

export async function speakAll(texts: string[], lang: Lang, rate: number, onEach: (i: number) => void) {
  if (!isNative) return web.speakAll(texts, lang, rate, onEach);
  stopSpeaking();
  const id = run;
  for (let i = 0; i < texts.length; i++) {
    if (id !== run) return false;
    onEach(i);
    if (!(await say(texts[i], lang, rate, id))) return false;
  }
  return true;
}

let exporting = false;

export function download(name: string, data: string, type = 'application/json') {
  if (!isNative) return web.download(name, data, type);
  if (exporting) return;
  exporting = true;
  // Reading packs are meant to be sent to someone; backups and CSV files are kept.
  native
    .exportFile({ name, data, type, share: name.endsWith('.lahilo.json') })
    .catch(() => alert('The file couldn’t be exported. Please try again.'))
    .finally(() => {
      exporting = false;
    });
}
