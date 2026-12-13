import { Capacitor } from '@capacitor/core';
import { BiometryType, NativeBiometric } from '@capgo/capacitor-native-biometric';
import { storage } from './storage';
import { tr } from '../i18n';
import { APP_NAME } from '../brand';

/* Защита приложения блокировкой телефона: отпечаток, лицо или PIN/графический ключ экрана. Только в APK. */

const KEY = 'finplatform-applock';
export const lockSupportedPlatform = () => Capacitor.isNativePlatform();
export const isLockEnabled = () => lockSupportedPlatform() && storage.get(KEY) === '1';
export const setLockEnabled = (v: boolean) => (v ? storage.set(KEY, '1') : storage.remove(KEY));

export async function lockAvailable(): Promise<boolean> {
  if (!lockSupportedPlatform()) return false;
  try { return (await NativeBiometric.isAvailable({ useFallback: true })).isAvailable; } catch { return false; }
}

export async function verifyWithPhoneLock(): Promise<boolean> {
  try {
    await NativeBiometric.verifyIdentity({
      title: tr('Вход в {app}', { app: APP_NAME }),
      subtitle: tr('Подтвердите, что это вы'),
      description: tr('Используйте отпечаток пальца, лицо или блокировку экрана'),
      negativeButtonText: tr('Отмена'),
      maxAttempts: 5,
      allowedBiometryTypes: [BiometryType.FINGERPRINT, BiometryType.FACE_AUTHENTICATION, BiometryType.IRIS_AUTHENTICATION, BiometryType.DEVICE_CREDENTIAL],
    });
    return true;
  } catch {
    return false;
  }
}
