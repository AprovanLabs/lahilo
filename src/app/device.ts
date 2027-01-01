import type { Lang } from '../core/types';

const LOCALE: Record<Lang, string> = { es: 'es-ES', en: 'en-US', fr: 'fr-FR' };

export const canSpeak = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

function voiceFor(lang: Lang) {
  const vs = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang));
  // Prefer voices installed on the device so text stays local.
  return vs.find((v) => v.localService && v.lang === LOCALE[lang]) ?? vs.find((v) => v.localService) ?? vs[0];
}

if (canSpeak()) speechSynthesis.getVoices();

export function hasVoice(lang: Lang) {
  if (!canSpeak()) return false;
  return speechSynthesis.getVoices().length === 0 || !!voiceFor(lang);
}

export const hasInstalledVoice = (lang: Lang) => canSpeak() && !!voiceFor(lang);

let run = 0;

export function stopSpeaking() {
  run++;
  if (canSpeak()) speechSynthesis.cancel();
}

export function speak(text: string, lang: Lang, rate = 0.9): Promise<boolean> {
  stopSpeaking();
  return say(text, lang, rate, run);
}

function say(text: string, lang: Lang, rate: number, id: number): Promise<boolean> {
  if (!canSpeak()) return Promise.resolve(false);
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE[lang];
    const v = voiceFor(lang);
    if (v) u.voice = v;
    u.rate = rate;
    u.onend = () => resolve(id === run);
    u.onerror = () => resolve(false);
    speechSynthesis.speak(u);
  });
}

/** Read passages in order, reporting each one as it starts. */
export async function speakAll(texts: string[], lang: Lang, rate: number, onEach: (i: number) => void) {
  stopSpeaking();
  const id = run;
  for (let i = 0; i < texts.length; i++) {
    if (id !== run) return false;
    onEach(i);
    if (!(await say(texts[i], lang, rate, id))) return false;
  }
  return true;
}

// Chrome's built-in on-device Translator API.
type TranslatorApi = {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: {
    sourceLanguage: string;
    targetLanguage: string;
  }): Promise<{ translate(t: string): Promise<string>; destroy?(): void }>;
};
const api = () => (globalThis as { Translator?: TranslatorApi }).Translator;

export async function canTranslate(from: Lang, to: Lang) {
  try {
    const a = await api()?.availability({ sourceLanguage: from, targetLanguage: to });
    return !!a && a !== 'unavailable' && a !== 'no';
  } catch {
    return false;
  }
}

const translators = new Map<string, ReturnType<TranslatorApi['create']>>();
export async function translateOnDevice(texts: string[], from: Lang, to: Lang, onProgress?: (n: number) => void) {
  const k = `${from}-${to}`;
  let t = translators.get(k);
  if (!t) {
    const a = api();
    if (!a) throw new Error('On-device translation is not available in this browser.');
    t = a.create({ sourceLanguage: from, targetLanguage: to });
    t.catch(() => translators.delete(k));
    translators.set(k, t);
  }
  const tr = await t;
  const out: string[] = [];
  for (const x of texts) {
    out.push(x.trim() ? await tr.translate(x) : '');
    onProgress?.(out.length);
  }
  return out;
}

export function download(name: string, data: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
