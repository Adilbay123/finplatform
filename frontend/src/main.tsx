import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { applyTheme, initialTheme } from './hooks/useTheme';
import './styles/index.css';

applyTheme(initialTheme());
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// PWA: service worker только для обычного веб-хостинга (https), не в Capacitor и не в превью
const isCapacitor = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !isCapacitor && import.meta.env.PROD && import.meta.env.MODE !== 'single') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
