// Possibile doppione: stesso giorno, stesso conto, stessa categoria (o conto di arrivo) e stesso importo.

import type { Movimento } from './tipi.ts';

export type Bozza = Pick<Movimento, 'tipo' | 'data' | 'importo' | 'contoId' | 'categoriaId' | 'contoDestId'>;

export function chiaveDoppione(m: Bozza): string {
  const dest = m.tipo === 'trasferimento' ? m.contoDestId : m.categoriaId;
  return [m.tipo, m.data, m.contoId, dest ?? '', m.importo].join('|');
}

export function trovaDoppione(movimenti: Movimento[], bozza: Bozza, escludiId?: string): Movimento | undefined {
  const k = chiaveDoppione(bozza);
  return movimenti.find((m) => m.id !== escludiId && chiaveDoppione(m) === k);
}

/** Quanti gruppi di movimenti identici ci sono (utile solo come informazione dopo un import). */
export function contaGruppiDoppioni(movimenti: Movimento[]): number {
  const n = new Map<string, number>();
  for (const m of movimenti) {
    const k = chiaveDoppione(m);
    n.set(k, (n.get(k) ?? 0) + 1);
  }
  let gruppi = 0;
  for (const v of n.values()) if (v > 1) gruppi++;
  return gruppi;
}
