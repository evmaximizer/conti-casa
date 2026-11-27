// Spese fisse e rate: scadenze, data di fine, quota rimborsata e avvisi.
// Le rate non creano movimenti da sole: si registrano con un tocco, così non si conta mai due volte.

import { aggiungiMesi, formatData, giorniTra, parti, quando } from './date.ts';
import type { Cadenza, Fissa, Movimento } from './tipi.ts';

export const CADENZE: Record<Cadenza, { mesi: number; nome: string }> = {
  mensile: { mesi: 1, nome: 'Ogni mese' },
  bimestrale: { mesi: 2, nome: 'Ogni 2 mesi' },
  trimestrale: { mesi: 3, nome: 'Ogni 3 mesi' },
  semestrale: { mesi: 6, nome: 'Ogni 6 mesi' },
  annuale: { mesi: 12, nome: 'Ogni anno' },
};

const MAX_RATE = 1200;

/** Scadenza della rata k (0 = prima). Il 31 diventa l'ultimo giorno dei mesi più corti. */
export function occorrenza(f: Fissa, k: number): string {
  return aggiungiMesi(f.primaScadenza, k * CADENZE[f.cadenza].mesi, parti(f.primaScadenza)[2]);
}

function indiceProssima(f: Fissa): number | null {
  let k = 0;
  if (f.ultimaPagata) {
    while (k < MAX_RATE && occorrenza(f, k) <= f.ultimaPagata) k++;
  }
  if (k >= MAX_RATE) return null;
  if (f.fine && occorrenza(f, k) > f.fine) return null;
  return k;
}

/** Prossima rata da registrare, o null se la spesa fissa è finita. */
export function prossimaScadenza(f: Fissa): string | null {
  const k = indiceProssima(f);
  return k === null ? null : occorrenza(f, k);
}

/** Rate ancora da pagare (compresa la prossima). null se non c'è una data di fine. */
export function rateRimanenti(f: Fissa): number | null {
  if (!f.fine) return null;
  const k = indiceProssima(f);
  if (k === null) return 0;
  let n = 0;
  while (n < MAX_RATE && occorrenza(f, k + n) <= f.fine) n++;
  return n;
}

export function costoNetto(f: Fissa): number {
  return Math.max(0, f.importo - f.rimborso);
}

/** Costo netto riportato a un mese (per sommare cadenze diverse). */
export function mensileNetto(f: Fissa): number {
  return Math.round(costoNetto(f) / CADENZE[f.cadenza].mesi);
}

export interface Avviso {
  tipo: 'scaduta' | 'scadenza' | 'ultima' | 'finita';
  fissaId: string;
  data: string;
  testo: string;
}

export function avvisiFisse(fisse: Fissa[], oggi: string, giorniAvviso: number): Avviso[] {
  const out: Avviso[] = [];
  for (const f of fisse) {
    if (f.archiviata) continue;
    const p = prossimaScadenza(f);
    if (p === null) {
      out.push({ tipo: 'finita', fissaId: f.id, data: f.fine ?? oggi,
        testo: `«${f.nome}» è finita: non ci sono altre rate. Puoi archiviarla.` });
      continue;
    }
    const g = giorniTra(oggi, p);
    const ultima = rateRimanenti(f) === 1;
    if (g < 0) {
      out.push({ tipo: 'scaduta', fissaId: f.id, data: p,
        testo: `«${f.nome}» era in scadenza il ${formatData(p)}: registrala o saltala.` });
    } else if (ultima && g <= Math.max(30, giorniAvviso)) {
      out.push({ tipo: 'ultima', fissaId: f.id, data: p,
        testo: `Ultima rata di «${f.nome}»: ${quando(g)} (${formatData(p)}). Poi è finita.` });
    } else if (g <= giorniAvviso) {
      out.push({ tipo: 'scadenza', fissaId: f.id, data: p,
        testo: `«${f.nome}» scade ${quando(g)} (${formatData(p)}).` });
    }
  }
  return out.sort((a, b) => a.data.localeCompare(b.data));
}

/** Registra la prossima rata: crea la spesa (e l'eventuale rimborso) e segna la rata come pagata. */
export function registraRata(
  f: Fissa, dataMovimento: string, nuovoId: () => string, adesso: number = Date.now(),
): { fissa: Fissa; movimenti: Movimento[] } {
  const p = prossimaScadenza(f);
  if (p === null) throw new Error('Non ci sono altre rate da registrare.');
  const movimenti: Movimento[] = [{
    id: nuovoId(), tipo: 'spesa', data: dataMovimento, importo: f.importo, contoId: f.contoId,
    categoriaId: f.categoriaId || undefined, nota: f.nome, origine: 'fissa', fissaId: f.id, creato: adesso,
  }];
  if (f.rimborso > 0 && f.categoriaRimborsoId) {
    movimenti.push({
      id: nuovoId(), tipo: 'entrata', data: dataMovimento, importo: f.rimborso, contoId: f.contoId,
      categoriaId: f.categoriaRimborsoId, nota: `Rimborso ${f.nome}`, origine: 'fissa', fissaId: f.id, creato: adesso,
    });
  }
  return { fissa: { ...f, ultimaPagata: p }, movimenti };
}

/**
 * Per una spesa fissa iniziata nel passato: considera pagate tutte le rate scadute prima di oggi
 * (sono già nello storico). Una rata che scade proprio oggi resta da pagare.
 */
export function allineaAOggi(f: Fissa, oggi: string): Fissa {
  let ultima: string | undefined;
  for (let k = 0; k < MAX_RATE; k++) {
    const d = occorrenza(f, k);
    if (d >= oggi || (f.fine && d > f.fine)) break;
    ultima = d;
  }
  return { ...f, ultimaPagata: ultima };
}

/** Salta la prossima rata senza creare movimenti (per esempio se è già stata inserita a mano). */
export function saltaRata(f: Fissa): Fissa {
  const p = prossimaScadenza(f);
  return p === null ? f : { ...f, ultimaPagata: p };
}
