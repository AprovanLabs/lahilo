import { Capacitor, registerPlugin } from '@capacitor/core';

type LahiloPlugin = {
  voices(): Promise<{ languages: string[] }>;
  speak(o: { text: string; locale: string; rate: number }): Promise<{ done: boolean }>;
  stopSpeaking(): Promise<void>;
  exportFile(o: { name: string; data: string; type: string; share: boolean }): Promise<{ saved: boolean }>;
  loadState(): Promise<{ value?: string }>;
  saveState(o: { value?: string }): Promise<void>;
  setTheme(o: { dark: boolean }): Promise<void>;
};

export const native = registerPlugin<LahiloPlugin>('Lahilo');
export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform();
