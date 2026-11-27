import { useEffect, useRef, useState } from 'preact/hooks';
import { oggi } from '../logic/date.ts';
import { statoApp, useDati } from '../store.ts';
import { Altro, FormConto } from './Altro.tsx';
import { Categorie, FormCategoria, type VistaGestione } from './Categorie.tsx';
import { Domande, Nav, type Foglio, type Navigazione } from './comuni.tsx';
import { Fisse, FormFissa, FormRegistra } from './Fisse.tsx';
import { FormMovimento, Movimenti, type Filtro } from './Movimenti.tsx';
import { FormObiettivo, FormVersamento, Obiettivi } from './Obiettivi.tsx';
import { Riepilogo } from './Riepilogo.tsx';

type Scheda = 'movimenti' | 'riepilogo' | 'fisse' | 'obiettivi' | 'categorie' | 'altro';

const SCHEDE: [Scheda, string, string][] = [
  ['movimenti', 'Movimenti', '≡'],
  ['riepilogo', 'Riepilogo', '◔'],
  ['fisse', 'Fisse', '↻'],
  ['obiettivi', 'Obiettivi', '◎'],
  ['categorie', 'Conti/Cat.', '◇'],
  ['altro', 'Altro', '⋯'],
];

export function App() {
  useDati();
  const [scheda, setScheda] = useState<Scheda>('movimenti');
  const [mese, setMese] = useState(oggi().slice(0, 7));
  const [filtro, setFiltro] = useState<Filtro>('tutti');
  const [vistaGestione, setVistaGestione] = useState<VistaGestione>('conti');
  const [foglio, setFoglio] = useState<Foglio | null>(null);
  const [messaggio, setMessaggio] = useState('');
  const timer = useRef<number>(0);

  // Il tasto «indietro» di Android chiude il foglio aperto invece di uscire dall'app.
  useEffect(() => {
    const f = () => setFoglio(null);
    addEventListener('popstate', f);
    return () => removeEventListener('popstate', f);
  }, []);

  const nav: Navigazione = {
    apri: (f) => {
      if (!foglio) history.pushState({ foglio: true }, '');
      setFoglio(f);
    },
    chiudi: () => {
      if (history.state?.foglio) history.back();
      else setFoglio(null);
    },
    avviso: (t) => {
      setMessaggio(t);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMessaggio(''), 3500);
    },
  };

  if (!statoApp().pronto) return <p class="vuoto">Caricamento…</p>;

  const piu = () => {
    if (scheda === 'fisse') nav.apri({ tipo: 'fissa' });
    else if (scheda === 'obiettivi') nav.apri({ tipo: 'obiettivo' });
    else if (scheda === 'categorie') nav.apri(vistaGestione === 'conti' ? { tipo: 'conto' } : { tipo: 'categoria', tipoIniziale: vistaGestione });
    else nav.apri({ tipo: 'movimento', tipoIniziale: scheda === 'movimenti' && filtro === 'entrata' ? 'entrata' : undefined });
  };

  return (
    <Nav.Provider value={nav}>
      <main>
        {scheda === 'movimenti' && <Movimenti mese={mese} cambiaMese={setMese} filtro={filtro} cambiaFiltro={setFiltro} />}
        {scheda === 'riepilogo' && <Riepilogo mese={mese} cambiaMese={setMese} />}
        {scheda === 'fisse' && <Fisse />}
        {scheda === 'obiettivi' && <Obiettivi />}
        {scheda === 'categorie' && <Categorie vista={vistaGestione} cambiaVista={setVistaGestione} />}
        {scheda === 'altro' && <Altro />}
      </main>
      <button class="fab" onClick={piu} aria-label={
        scheda === 'fisse' ? 'Nuova spesa fissa' : scheda === 'obiettivi' ? 'Nuovo obiettivo'
          : scheda === 'categorie' ? (vistaGestione === 'conti' ? 'Nuovo conto' : 'Nuova categoria') : 'Nuovo movimento'}>+</button>
      <nav class="schede-nav">
        {SCHEDE.map(([s, nome, icona]) => (
          <button key={s} class={s === scheda ? 'attiva' : ''} aria-current={s === scheda ? 'page' : undefined}
            onClick={() => { setScheda(s); scrollTo(0, 0); }}>
            <span aria-hidden="true">{icona}</span>{nome}
          </button>
        ))}
      </nav>
      {messaggio && <div class="toast" role="status">{messaggio}</div>}
      <Domande />
      {foglio?.tipo === 'movimento' && <FormMovimento iniziale={foglio.movimento} tipoIniziale={foglio.tipoIniziale} key={foglio.movimento?.id ?? 'nuovo'} />}
      {foglio?.tipo === 'fissa' && <FormFissa iniziale={foglio.fissa} />}
      {foglio?.tipo === 'registra' && <FormRegistra fissa={foglio.fissa} />}
      {foglio?.tipo === 'obiettivo' && <FormObiettivo iniziale={foglio.obiettivo} />}
      {foglio?.tipo === 'versamento' && <FormVersamento obiettivo={foglio.obiettivo} />}
      {foglio?.tipo === 'conto' && <FormConto iniziale={foglio.conto} />}
      {foglio?.tipo === 'categoria' && <FormCategoria iniziale={foglio.categoria} tipoIniziale={foglio.tipoIniziale} />}
    </Nav.Provider>
  );
}
