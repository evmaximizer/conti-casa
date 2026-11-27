// Stato dell'app: tutti i dati in memoria (sono pochi), ogni modifica salvata subito in IndexedDB.

import { useEffect, useState } from 'preact/hooks';
import { caricaTutto, scrivi, sostituisciTutto, type Lista } from './db.ts';
import { registraRata, saltaRata } from './logic/fisse.ts';
import { importaStorico as converti, orfaniDopoSostituzione } from './logic/storico.ts';
import {
  datiVuoti, nuovoId, type Categoria, type Conto, type Dati, type Fissa, type Impostazioni, type Movimento, type Obiettivo,
} from './logic/tipi.ts';

type TipoLista = { conti: Conto; categorie: Categoria; movimenti: Movimento; fisse: Fissa; obiettivi: Obiettivo };

let dati: Dati = datiVuoti();
let pronto = false;
let nuovaVersione = false;
let versione = 0;
const ascoltatori = new Set<() => void>();

function avvisa() {
  versione++;
  for (const f of ascoltatori) f();
}

export function useDati(): Dati {
  const [, aggiorna] = useState(0);
  const vista = versione;
  useEffect(() => {
    const f = () => aggiorna((v) => v + 1);
    ascoltatori.add(f);
    // Se i dati sono cambiati fra il disegno e l'iscrizione, ridisegna subito.
    if (versione !== vista) f();
    return () => void ascoltatori.delete(f);
  }, []);
  return dati;
}

export const statoApp = () => ({ pronto, nuovaVersione });

export function segnaNuovaVersione() {
  nuovaVersione = true;
  avvisa();
}

export async function avvia() {
  dati = await caricaTutto();
  pronto = true;
  avvisa();
}

type Elemento = { id: string };

/** Mette (aggiunge o sostituisce) e toglie elementi da una lista, in memoria e sul dispositivo. */
async function modifica(
  cambi: Partial<Record<Lista, { metti?: Elemento[]; togli?: string[] }>>,
  impostazioni?: Partial<Impostazioni>,
) {
  const imp = impostazioni ? { ...dati.impostazioni, ...impostazioni } : undefined;
  await scrivi(cambi, imp);
  const nuovi: Dati = { ...dati };
  for (const [lista, c] of Object.entries(cambi) as [Lista, { metti?: Elemento[]; togli?: string[] }][]) {
    const togli = new Set([...(c.togli ?? []), ...(c.metti ?? []).map((e) => e.id)]);
    const resto = (dati[lista] as Elemento[]).filter((e) => !togli.has(e.id));
    (nuovi[lista] as Elemento[]) = [...resto, ...(c.metti ?? [])];
  }
  if (imp) nuovi.impostazioni = imp;
  dati = nuovi;
  avvisa();
}

export const salva = <L extends Lista>(lista: L, e: TipoLista[L]) => modifica({ [lista]: { metti: [e] } });
export const elimina = (lista: Lista, id: string) => modifica({ [lista]: { togli: [id] } });
export const impostazioni = (i: Partial<Impostazioni>) => modifica({}, i);

export function salvaMovimento(m: Movimento) {
  return modifica({ movimenti: { metti: [m] } }, { ultimoContoId: m.contoId });
}

export function registra(f: Fissa, data: string) {
  const r = registraRata(f, data, nuovoId);
  return modifica({ fisse: { metti: [r.fissa] }, movimenti: { metti: r.movimenti } });
}

export function salta(f: Fissa) {
  return modifica({ fisse: { metti: [saltaRata(f)] } });
}

/**
 * Elimina una categoria. I suoi movimenti restano: passano a «verso» se indicata, altrimenti
 * restano senza categoria (i totali non cambiano). Lo stesso per le spese fisse che la usano.
 */
export function eliminaCategoria(id: string, verso?: string) {
  return modifica({
    movimenti: { metti: dati.movimenti.filter((m) => m.categoriaId === id).map((m) => ({ ...m, categoriaId: verso })) },
    fisse: { metti: dati.fisse.filter((f) => f.categoriaId === id || f.categoriaRimborsoId === id).map((f) => ({
      ...f,
      categoriaId: f.categoriaId === id ? verso ?? '' : f.categoriaId,
      categoriaRimborsoId: f.categoriaRimborsoId === id ? verso : f.categoriaRimborsoId,
    })) },
    categorie: { togli: [id] },
  });
}

export function haStorico(): boolean {
  return dati.movimenti.some((m) => m.origine === 'storico');
}

/** Importa lo storico. Se sostituisci, toglie prima i movimenti di un import precedente. */
export async function importaStorico(righe: unknown, sostituisci: boolean) {
  const e = converti(righe, dati, nuovoId);
  const tolti = sostituisci ? dati.movimenti.filter((m) => m.origine === 'storico') : [];
  const restano = [...dati.movimenti.filter((m) => !tolti.includes(m)), ...e.movimenti];
  // Conti e categorie rimasti vuoti dopo la sostituzione (per esempio creati da un import sbagliato) se ne vanno.
  const orfani = orfaniDopoSostituzione(dati, tolti, restano);
  await modifica({
    conti: { metti: e.contiNuovi, togli: orfani.conti },
    categorie: { metti: e.categorieNuove, togli: orfani.categorie },
    movimenti: { metti: e.movimenti, togli: tolti.map((m) => m.id) },
  });
  return e;
}

export async function ripristina(d: Dati) {
  await sostituisciTutto(d);
  dati = d;
  avvisa();
}

export async function cancellaTutto() {
  await ripristina(datiVuoti());
}
