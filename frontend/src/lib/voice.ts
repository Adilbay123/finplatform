import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { speechLocale } from '../i18n';

/* Голосовой ввод: в APK — системное распознавание Android (плагин), в браузере — Web Speech API. */

type WebRec = {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void;
};
const WebSpeech = (): (new () => WebRec) | undefined =>
  (window as unknown as { SpeechRecognition?: new () => WebRec; webkitSpeechRecognition?: new () => WebRec }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => WebRec }).webkitSpeechRecognition;

export const isNative = () => Capacitor.isNativePlatform();

export function voiceSupported(): boolean {
  return isNative() || !!WebSpeech();
}

let active: WebRec | null = null;

export async function listen(): Promise<string> {
  const lang = speechLocale();
  if (isNative()) {
    const perm = await SpeechRecognition.requestPermissions();
    if (perm.speechRecognition !== 'granted') throw new Error('Нет доступа к микрофону. Разрешите его в настройках телефона.');
    const { available } = await SpeechRecognition.available();
    if (!available) throw new Error('Распознавание речи недоступно на этом устройстве');
    const res = await SpeechRecognition.start({ language: lang, maxResults: 1, popup: true, partialResults: false, prompt: '' });
    const text = res.matches?.[0]?.trim();
    if (!text) throw new Error('Ничего не услышали, попробуйте ещё раз');
    return text;
  }
  const Rec = WebSpeech();
  if (!Rec) throw new Error('Голосовой ввод не поддерживается этим браузером. Используйте Chrome или Android-приложение.');
  return new Promise((resolve, reject) => {
    const rec = new Rec();
    active = rec;
    rec.lang = lang; rec.interimResults = false; rec.maxAlternatives = 1; rec.continuous = false;
    let done = false;
    rec.onresult = (e) => { done = true; resolve(e.results[0][0].transcript.trim()); };
    rec.onerror = (e) => {
      done = true;
      const map: Record<string, string> = {
        'not-allowed': 'Нет доступа к микрофону. Разрешите его в настройках браузера.',
        'service-not-allowed': 'Нет доступа к микрофону. Разрешите его в настройках браузера.',
        'no-speech': 'Ничего не услышали, попробуйте ещё раз',
        'language-not-supported': 'Распознавание этого языка недоступно на устройстве',
        network: 'Для распознавания речи нужен интернет',
        aborted: 'Запись остановлена',
      };
      reject(new Error(map[e.error] ?? 'Не удалось распознать речь'));
    };
    rec.onend = () => { active = null; if (!done) reject(new Error('Ничего не услышали, попробуйте ещё раз')); };
    try { rec.start(); } catch { reject(new Error('Не удалось включить микрофон')); }
  });
}

export function stopListening() {
  if (isNative()) void SpeechRecognition.stop().catch(() => {});
  active?.stop();
}
