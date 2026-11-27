// Pezzi d'interfaccia riusati in più schermate.

import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { formatEuro } from '../logic/soldi.ts';
import type { Categoria, Conto, Fissa, Movimento, Obiettivo, Tipo } from '../logic/tipi.ts';

export type Foglio =
  | { tipo: 'movimento'; movimento?: Movimento; tipoIniziale?: Tipo }
  | { tipo: 'fissa'; fissa?: Fissa }
  | { tipo: 'registra'; fissa: Fissa }
  | { tipo: 'obiettivo'; obiettivo?: Obiettivo }
  | { tipo: 'versamento'; obiettivo: Obiettivo }
  | { tipo: 'conto'; conto?: Conto }
  | { tipo: 'categoria'; categoria?: Categoria; tipoIniziale?: 'spesa' | 'entrata' };

export interface Navigazione {
  apri: (f: Foglio) => void;
  chiudi: () => void;
  avviso: (testo: string) => void;
}

export const Nav = createContext<Navigazione>({ apri: () => {}, chiudi: () => {}, avviso: () => {} });
export const useNav = () => useContext(Nav);

export function Euro({ c, segno }: { c: number; segno?: '+' | '-' }) {
  return <span class="euro">{segno === '-' ? '−' : segno ?? ''}{formatEuro(c)}</span>;
}

export function FoglioBase({ titolo, children, chiudi }: { titolo: string; children: ComponentChildren; chiudi: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-fuoco]')?.focus();
  }, []);
  return (
    <div class="velo" onClick={(e) => e.target === e.currentTarget && chiudi()}>
      <div class="foglio" role="dialog" aria-modal="true" aria-label={titolo} ref={ref}>
        <div class="foglio-testa">
          <h2>{titolo}</h2>
          <button class="icona" onClick={chiudi} aria-label="Chiudi">✕</button>
        </div>
        <div class="foglio-corpo">{children}</div>
      </div>
    </div>
  );
}

export function Segmenti<T extends string>({ valore, opzioni, cambia }: {
  valore: T; opzioni: [T, string][]; cambia: (v: T) => void;
}) {
  return (
    <div class="segmenti" role="tablist">
      {opzioni.map(([v, t]) => (
        <button role="tab" aria-selected={v === valore} class={v === valore ? 'attivo' : ''}
          onClick={() => cambia(v)} key={v}>{t}</button>
      ))}
    </div>
  );
}

export function Pallino({ colore }: { colore?: string }) {
  return <span class="pallino" style={{ background: colore ?? 'var(--tenue)' }} />;
}

export function Vuoto({ children }: { children: ComponentChildren }) {
  return <p class="vuoto">{children}</p>;
}

/** Fa scaricare un file generato nell'app (resta tutto sul dispositivo). */
export function scarica(nome: string, contenuto: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenuto], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Apre la scelta di un file e ne restituisce il testo. Di proposito senza filtro sul tipo:
 * su Android a volte i .json risultano non selezionabili. Il contenuto si controlla dopo.
 */
export function scegliFile(accetta?: string): Promise<string | null> {
  return new Promise((ok) => {
    const i = document.createElement('input');
    i.type = 'file';
    if (accetta) i.accept = accetta;
    i.dataset.scelta = 'file';
    i.style.display = 'none';
    i.onchange = async () => {
      const f = i.files?.[0];
      i.remove();
      ok(f ? await f.text() : null);
    };
    document.body.appendChild(i);
    i.click();
  });
}

/*
 * Conferme e richieste di testo disegnate dentro l'app, al posto di confirm() e prompt() del browser:
 * nell'app installata quelle finestre a volte non compaiono, e il tasto non fa niente.
 */
interface Domanda { testo: string; ok: string; pericolo: boolean; campo: boolean; risposta: (v: string | null) => void }
let mostraDomanda: ((d: Domanda | null) => void) | null = null;

function domanda(d: Omit<Domanda, 'risposta'>): Promise<string | null> {
  return new Promise((risposta) => {
    if (mostraDomanda) mostraDomanda({ ...d, risposta });
    else risposta(d.campo ? prompt(d.testo) : confirm(d.testo) ? '' : null);
  });
}

/** Chiede conferma: true se si tocca il bottone di conferma. */
export const chiedi = (testo: string, ok = 'OK', pericolo = false) =>
  domanda({ testo, ok, pericolo, campo: false }).then((v) => v !== null);

/** Chiede un testo: null se si annulla o si lascia vuoto. */
export const chiediTesto = (testo: string) =>
  domanda({ testo, ok: 'OK', pericolo: false, campo: true }).then((v) => v?.trim() || null);

export function Domande() {
  const [d, setD] = useState<Domanda | null>(null);
  const [testo, setTesto] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    mostraDomanda = (x) => { setTesto(''); setD(x); };
    return () => { mostraDomanda = null; };
  }, []);
  useEffect(() => { if (d?.campo) campo.current?.focus(); }, [d]);
  if (!d) return null;
  const rispondi = (v: string | null) => { setD(null); d.risposta(v); };
  return (
    <div class="velo centro" onClick={(e) => e.target === e.currentTarget && rispondi(null)}>
      <div class="domanda" role="alertdialog" aria-modal="true">
        <p>{d.testo}</p>
        {d.campo && <input ref={campo} value={testo} maxLength={40} onInput={(e) => setTesto(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && rispondi(testo)} />}
        <div class="bottoni-domanda">
          <button class="secondario" onClick={() => rispondi(null)}>Annulla</button>
          <button class={'primario' + (d.pericolo ? ' pericolo' : '')} onClick={() => rispondi(d.campo ? testo : '')}>{d.ok}</button>
        </div>
      </div>
    </div>
  );
}
