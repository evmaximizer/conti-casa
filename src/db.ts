// Salvataggio sul dispositivo con IndexedDB. Niente server: i dati restano solo qui.

import { datiVuoti, IMPOSTAZIONI_INIZIALI, type Dati, type Impostazioni } from './logic/tipi.ts';

const NOME_DB = 'conti-casa';
export const LISTE = ['conti', 'categorie', 'movimenti', 'fisse', 'obiettivi'] as const;
export type Lista = (typeof LISTE)[number];
const IMPOSTAZIONI = 'impostazioni';

let aperto: Promise<IDBDatabase> | null = null;

function apri(): Promise<IDBDatabase> {
  aperto ??= new Promise((ok, ko) => {
    const r = indexedDB.open(NOME_DB, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const l of LISTE) if (!db.objectStoreNames.contains(l)) db.createObjectStore(l, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(IMPOSTAZIONI)) db.createObjectStore(IMPOSTAZIONI);
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return aperto;
}

function fine(t: IDBTransaction): Promise<void> {
  return new Promise((ok, ko) => {
    t.oncomplete = () => ok();
    t.onerror = () => ko(t.error);
    t.onabort = () => ko(t.error ?? new Error('Salvataggio annullato'));
  });
}

function richiesta<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, ko) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}

export async function caricaTutto(): Promise<Dati> {
  const db = await apri();
  const t = db.transaction([...LISTE, IMPOSTAZIONI], 'readonly');
  const d = datiVuoti();
  const [conti, categorie, movimenti, fisse, obiettivi, imp] = await Promise.all([
    ...LISTE.map((l) => richiesta(t.objectStore(l).getAll())),
    richiesta(t.objectStore(IMPOSTAZIONI).get('app')),
  ]);
  Object.assign(d, { conti, categorie, movimenti, fisse, obiettivi });
  d.impostazioni = { ...IMPOSTAZIONI_INIZIALI, ...((imp as Impostazioni | undefined) ?? {}) };
  return d;
}

/** Scrive ed elimina in un'unica transazione: o va tutto, o niente. */
export async function scrivi(
  modifiche: Partial<Record<Lista, { metti?: object[]; togli?: string[] }>>,
  impostazioni?: Impostazioni,
): Promise<void> {
  const db = await apri();
  const t = db.transaction([...LISTE, IMPOSTAZIONI], 'readwrite');
  for (const l of LISTE) {
    const m = modifiche[l];
    if (!m) continue;
    const s = t.objectStore(l);
    for (const id of m.togli ?? []) s.delete(id);
    for (const o of m.metti ?? []) s.put(o);
  }
  if (impostazioni) t.objectStore(IMPOSTAZIONI).put(impostazioni, 'app');
  await fine(t);
}

/** Sostituisce tutti i dati (ripristino da copia o cancellazione). */
export async function sostituisciTutto(d: Dati): Promise<void> {
  const db = await apri();
  const t = db.transaction([...LISTE, IMPOSTAZIONI], 'readwrite');
  for (const l of LISTE) {
    const s = t.objectStore(l);
    s.clear();
    for (const o of d[l]) s.put(o);
  }
  t.objectStore(IMPOSTAZIONI).put(d.impostazioni, 'app');
  await fine(t);
}
