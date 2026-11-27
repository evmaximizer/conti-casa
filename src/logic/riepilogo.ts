// Totali di un periodo. I trasferimenti restano fuori; le categorie «risparmio» si contano a parte.

import type { Categoria, Conto, Movimento } from './tipi.ts';

export interface Totali {
  entrate: number;
  /** Spese vere, senza gli accantonamenti. */
  spese: number;
  /** Accantonamenti (spese in categorie segnate come risparmio). */
  risparmio: number;
  /** entrate − spese − risparmio */
  rimasto: number;
  perCategoria: Map<string, number>;
  movimenti: number;
}

/** Chiavi di perCategoria per i movimenti senza categoria (per esempio dopo aver eliminato la loro). */
export const SENZA = { spesa: 'senza|spesa', entrata: 'senza|entrata' } as const;

/** prefisso: "2026" per l'anno, "2026-11" per il mese, "" per tutto. */
export function totaliPeriodo(movimenti: Movimento[], categorie: Categoria[], prefisso: string): Totali {
  const risparmio = new Set(categorie.filter((c) => c.risparmio).map((c) => c.id));
  const t: Totali = { entrate: 0, spese: 0, risparmio: 0, rimasto: 0, perCategoria: new Map(), movimenti: 0 };
  for (const m of movimenti) {
    if (!m.data.startsWith(prefisso) || m.tipo === 'trasferimento') continue;
    t.movimenti++;
    if (m.tipo === 'entrata') t.entrate += m.importo;
    else if (m.categoriaId && risparmio.has(m.categoriaId)) t.risparmio += m.importo;
    else t.spese += m.importo;
    const k = m.categoriaId || (m.tipo === 'entrata' ? SENZA.entrata : SENZA.spesa);
    t.perCategoria.set(k, (t.perCategoria.get(k) ?? 0) + m.importo);
  }
  t.rimasto = t.entrate - t.spese - t.risparmio;
  return t;
}

export function totaliPerMese(movimenti: Movimento[], categorie: Categoria[], anno: number): Totali[] {
  return Array.from({ length: 12 }, (_, i) =>
    totaliPeriodo(movimenti, categorie, `${anno}-${String(i + 1).padStart(2, '0')}`));
}

export function anniPresenti(movimenti: Movimento[]): number[] {
  return [...new Set(movimenti.map((m) => Number(m.data.slice(0, 4))))].sort((a, b) => b - a);
}

export function saldi(conti: Conto[], movimenti: Movimento[]): Map<string, number> {
  const s = new Map(conti.map((c) => [c.id, c.saldoIniziale]));
  const add = (id: string | undefined, v: number) => {
    if (id) s.set(id, (s.get(id) ?? 0) + v);
  };
  for (const m of movimenti) {
    if (m.tipo === 'entrata') add(m.contoId, m.importo);
    else if (m.tipo === 'spesa') add(m.contoId, -m.importo);
    else {
      add(m.contoId, -m.importo);
      add(m.contoDestId, m.importo);
    }
  }
  return s;
}
