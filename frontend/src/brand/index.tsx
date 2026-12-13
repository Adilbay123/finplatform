import logoUrl from './logo.svg';

/**
 * Бренд приложения. Чтобы сменить логотип — замените src/brand/logo.svg и выполните
 * `python3 scripts/generate_icons.py` и `python3 scripts/generate_android_res.py` (иконки сайта и Android).
 * Чтобы сменить название — поменяйте APP_NAME здесь, а также index.html, manifest.webmanifest,
 * capacitor.config.ts и android/app/src/main/res/values/strings.xml.
 */
export const APP_NAME = 'Тыйын';

export function BrandMark({ size = 36, className }: { size?: number; className?: string }) {
  return <img src={logoUrl} width={size} height={size} alt="" aria-hidden="true" className={className} draggable={false} />;
}
