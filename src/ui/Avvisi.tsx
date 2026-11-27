// Avvisi in cima alla schermata principale: rate in scadenza o finite, copia di sicurezza, nuova versione.
// Senza server non ci sono notifiche push: gli avvisi compaiono quando si apre l'app.

import { oggi } from '../logic/date.ts';
import { avvisiFisse } from '../logic/fisse.ts';
import { salva, statoApp, useDati } from '../store.ts';
import { useNav } from './comuni.tsx';
import { esportaCopia } from './Altro.tsx';

const SETTIMANA = 7 * 86400000;

export function Avvisi() {
  const d = useDati();
  const nav = useNav();
  const lista = avvisiFisse(d.fisse, oggi(), d.impostazioni.giorniAvviso);
  const ultima = d.impostazioni.ultimaCopia;
  const servecopia = d.movimenti.length > 0 && (!ultima || Date.now() - ultima > SETTIMANA);
  const { nuovaVersione } = statoApp();

  if (!lista.length && !servecopia && !nuovaVersione) return null;
  return (
    <div class="avvisi">
      {nuovaVersione && (
        <div class="avviso info">
          <span>È pronta una nuova versione dell'app.</span>
          <button onClick={() => location.reload()}>Aggiorna</button>
        </div>
      )}
      {servecopia && (
        <div class="avviso">
          <span>{ultima
            ? `Ultima copia di sicurezza ${Math.floor((Date.now() - ultima) / 86400000)} giorni fa. I dati sono solo su questo telefono: fanne una nuova.`
            : 'Non hai ancora fatto una copia di sicurezza. I dati sono solo su questo telefono.'}</span>
          <button onClick={() => esportaCopia(d, nav.avviso)}>Fai la copia</button>
        </div>
      )}
      {lista.map((a) => {
        const f = d.fisse.find((x) => x.id === a.fissaId)!;
        return (
          <div class={'avviso' + (a.tipo === 'scaduta' ? ' forte' : '')} key={a.fissaId}>
            <span>{a.testo}</span>
            {a.tipo === 'finita'
              ? <button onClick={() => salva('fisse', { ...f, archiviata: true })}>Archivia</button>
              : <button onClick={() => nav.apri({ tipo: 'registra', fissa: f })}>Registra</button>}
          </div>
        );
      })}
    </div>
  );
}
