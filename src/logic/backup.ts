// Copia di sicurezza in JSON (completa) ed export dei movimenti in CSV per Excel italiano.

import { IMPOSTAZIONI_INIZIALI, type Dati } from './tipi.ts';
import { eStorico } from './storico.ts';

const FORMATO = 'conti-casa-copia';
const VERSIONE = 1;

export function creaCopia(dati: Dati, adesso: Date = new Date()) {
  return { formato: FORMATO, versione: VERSIONE, esportato: adesso.toISOString(), dati };
}

export type TipoFile = 'copia' | 'storico' | 'sconosciuto';

export function riconosciFile(json: unknown): TipoFile {
  if (eStorico(json)) return 'storico';
  if (json && typeof json === 'object' && (json as { formato?: unknown }).formato === FORMATO) return 'copia';
  return 'sconosciuto';
}

/** Controlla una copia e restituisce i dati da ripristinare. Lancia un errore leggibile se non va. */
export function leggiCopia(json: unknown): Dati {
  if (riconosciFile(json) !== 'copia') throw new Error('Questo file non è una copia di sicurezza di Conti di casa.');
  const c = json as { versione?: number; dati?: Partial<Dati> };
  if (typeof c.versione !== 'number' || c.versione > VERSIONE) {
    throw new Error('La copia è stata fatta con una versione più nuova dell\'app: aggiorna l\'app e riprova.');
  }
  const d = c.dati ?? {};
  const liste = ['conti', 'categorie', 'movimenti', 'fisse', 'obiettivi'] as const;
  for (const k of liste) {
    if (!Array.isArray(d[k])) throw new Error(`La copia è danneggiata: manca l'elenco «${k}».`);
  }
  for (const m of d.movimenti!) {
    if (!m || typeof m.id !== 'string' || !Number.isInteger(m.importo) || typeof m.data !== 'string') {
      throw new Error('La copia è danneggiata: c\'è un movimento non valido.');
    }
  }
  return {
    conti: d.conti!, categorie: d.categorie!, movimenti: d.movimenti!, fisse: d.fisse!, obiettivi: d.obiettivi!,
    impostazioni: { ...IMPOSTAZIONI_INIZIALI, ...(d.impostazioni ?? {}) },
  };
}

function campo(v: string): string {
  return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function importoCsv(centesimi: number): string {
  const segno = centesimi < 0 ? '-' : '';
  const a = Math.abs(centesimi);
  return `${segno}${Math.floor(a / 100)},${String(a % 100).padStart(2, '0')}`;
}

const TIPI = { spesa: 'Spesa', entrata: 'Entrata', trasferimento: 'Trasferimento' } as const;

/** CSV con «;», virgola decimale e BOM UTF-8: si apre bene con Excel in italiano. */
export function csvMovimenti(dati: Dati): string {
  const conti = new Map(dati.conti.map((c) => [c.id, c.nome]));
  const cat = new Map(dati.categorie.map((c) => [c.id, c.nome]));
  const righe = [['Data', 'Tipo', 'Conto', 'Categoria o conto di arrivo', 'Importo', 'Nota'].join(';')];
  const ordinati = [...dati.movimenti].sort((a, b) => a.data.localeCompare(b.data) || a.creato - b.creato);
  for (const m of ordinati) {
    const dest = m.tipo === 'trasferimento' ? conti.get(m.contoDestId ?? '') : cat.get(m.categoriaId ?? '');
    righe.push([
      m.data, TIPI[m.tipo], conti.get(m.contoId) ?? '', dest ?? '', importoCsv(m.importo), m.nota ?? '',
    ].map(campo).join(';'));
  }
  return '﻿' + righe.join('\r\n') + '\r\n';
}
