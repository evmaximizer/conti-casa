// Import dello storico esportato dall'app precedente (lista di righe {y, sec, d, fr, to, a}).
// Non si deduplica nulla: lo storico va preso così com'è, perché i totali devono tornare al centesimo.

import { daGMA } from './date.ts';
import { centesimiDa } from './soldi.ts';
import { coloreDa, type Categoria, type Conto, type Movimento, type TipoCategoria } from './tipi.ts';

interface Riga {
  sec: string;
  d: string;
  fr: string;
  to: string;
  a: number;
}

export interface EsitoStorico {
  contiNuovi: Conto[];
  categorieNuove: Categoria[];
  movimenti: Movimento[];
  righe: number;
  scartate: number;
}

export function eStorico(x: unknown): boolean {
  return Array.isArray(x) && x.length > 0 && x.every((r) =>
    r && typeof r === 'object' && 'sec' in r && 'd' in r && 'fr' in r && 'to' in r && 'a' in r);
}

export function importaStorico(
  righe: unknown,
  esistenti: { conti: Conto[]; categorie: Categoria[] },
  nuovoId: () => string,
  adesso: number = Date.now(),
): EsitoStorico {
  if (!Array.isArray(righe)) throw new Error('Il file non contiene una lista di movimenti.');

  const conti = new Map(esistenti.conti.map((c) => [c.nome, c]));
  const categorie = new Map(esistenti.categorie.map((c) => [`${c.tipo}|${c.nome}`, c]));
  const contiNuovi: Conto[] = [];
  const categorieNuove: Categoria[] = [];
  let coloreProssimo = esistenti.categorie.length;

  const conto = (nome: string): string => {
    let c = conti.get(nome);
    if (!c) {
      c = { id: nuovoId(), nome, saldoIniziale: 0 };
      conti.set(nome, c);
      contiNuovi.push(c);
    }
    return c.id;
  };
  const categoria = (tipo: TipoCategoria, nome: string): string => {
    const k = `${tipo}|${nome}`;
    let c = categorie.get(k);
    if (!c) {
      c = { id: nuovoId(), nome, tipo, colore: coloreDa(coloreProssimo++), risparmio: false };
      categorie.set(k, c);
      categorieNuove.push(c);
    }
    return c.id;
  };

  const movimenti: Movimento[] = [];
  let scartate = 0;
  for (const r of righe as Riga[]) {
    const data = r && daGMA(r.d);
    const fr = r && typeof r.fr === 'string' ? r.fr.trim() : '';
    const to = r && typeof r.to === 'string' ? r.to.trim() : '';
    const importo = r && typeof r.a === 'number' && Number.isFinite(r.a) ? centesimiDa(Math.abs(r.a)) : 0;
    if (!data || !fr || !to || importo <= 0) {
      scartate++;
      continue;
    }
    const base = { id: nuovoId(), data, importo, origine: 'storico' as const, creato: adesso };
    if (r.sec === 'Spese') {
      movimenti.push({ ...base, tipo: 'spesa', contoId: conto(fr), categoriaId: categoria('spesa', to) });
    } else if (r.sec === 'Entrate') {
      movimenti.push({ ...base, tipo: 'entrata', contoId: conto(to), categoriaId: categoria('entrata', fr) });
    } else if (r.sec === 'Trasferimenti') {
      movimenti.push({ ...base, tipo: 'trasferimento', contoId: conto(fr), contoDestId: conto(to) });
    } else {
      scartate++;
    }
  }
  return { contiNuovi, categorieNuove, movimenti, righe: righe.length, scartate };
}
