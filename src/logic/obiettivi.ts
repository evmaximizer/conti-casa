// Obiettivo o salvadanaio: quanto manca e quando ci si arriva al ritmo attuale.

import { aggiungiMesi, parti } from './date.ts';
import type { Obiettivo } from './tipi.ts';

export interface Previsione {
  versato: number;
  mancante: number;
  /** 0–100 */
  percentuale: number;
  raggiunto: boolean;
  /** Media versata al mese, dal mese del primo versamento a quello di oggi compresi. */
  mediaMensile: number;
  /** Mese previsto di arrivo (aaaa-mm), se calcolabile. */
  arrivo?: string;
  mesiMancanti?: number;
}

export function previsione(o: Obiettivo, oggi: string): Previsione {
  const versato = o.versamenti.reduce((s, v) => s + v.importo, 0);
  const mancante = Math.max(0, o.target - versato);
  const percentuale = o.target > 0 ? Math.min(100, Math.floor((versato * 100) / o.target)) : 0;
  const raggiunto = o.target > 0 && versato >= o.target;
  if (o.versamenti.length === 0) return { versato, mancante, percentuale, raggiunto, mediaMensile: 0 };

  const primo = o.versamenti.reduce((a, v) => (v.data < a ? v.data : a), o.versamenti[0].data);
  const [y1, m1] = parti(primo);
  const [y2, m2] = parti(oggi);
  const mesi = Math.max(1, y2 * 12 + m2 - (y1 * 12 + m1) + 1);
  const mediaMensile = Math.round(versato / mesi);
  if (raggiunto || mediaMensile <= 0) return { versato, mancante, percentuale, raggiunto, mediaMensile };

  const mesiMancanti = Math.ceil(mancante / mediaMensile);
  return {
    versato, mancante, percentuale, raggiunto, mediaMensile, mesiMancanti,
    arrivo: aggiungiMesi(oggi, mesiMancanti, 1).slice(0, 7),
  };
}
