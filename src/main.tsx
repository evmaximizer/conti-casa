import { render } from 'preact';
import './stile.css';
import { avvia, segnaNuovaVersione } from './store.ts';
import { App } from './ui/App.tsx';

render(<App />, document.getElementById('app')!);

avvia().catch((e) => {
  document.getElementById('app')!.textContent =
    'Non riesco ad aprire i dati salvati su questo dispositivo. Dettaglio: ' + String(e?.message ?? e);
});

// Chiede al browser di non cancellare i dati per liberare spazio: esistono solo qui.
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const cera = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (cera) segnaNuovaVersione();
  });
}
