import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { applyUiScale, loadUiScale } from './utils/storage.ts';

declare global {
  interface Window {
    __deferredInstallPrompt?: Event | null;
  }
}

applyUiScale(loadUiScale());

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__deferredInstallPrompt = e;
});

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
