// Importi in centesimi interi: mai sommare numeri con la virgola.

const formato = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

export function formatEuro(centesimi: number): string {
  return formato.format(centesimi / 100);
}

export function centesimiDa(euro: number): number {
  return Math.round(euro * 100);
}

/** Legge "12,50", "12.5", "1.234,56", "€ 8" → centesimi. null se non valido o non positivo. */
export function leggiImporto(testo: string): number | null {
  const t = String(testo).replace(/[\s€]/g, '');
  if (!t) return null;
  const virgola = t.lastIndexOf(',');
  const punto = t.lastIndexOf('.');
  const sep = Math.max(virgola, punto);
  let intera = t;
  let decimali = '';
  if (sep >= 0) {
    const dopo = t.slice(sep + 1);
    const soloPuntiMigliaia = virgola < 0 && (t.match(/\./g) ?? []).length > 1 && dopo.length === 3;
    if (!soloPuntiMigliaia) {
      intera = t.slice(0, sep);
      decimali = dopo;
    }
  }
  intera = intera.replace(/[.,]/g, '');
  if (!/^\d*$/.test(intera) || !/^\d{0,2}$/.test(decimali) || intera + decimali === '') return null;
  const c = Number(intera || '0') * 100 + Number((decimali + '00').slice(0, 2));
  return c > 0 && Number.isSafeInteger(c) ? c : null;
}

/** Centesimi → testo per un campo modificabile ("12,50", "8"). */
export function importoPerCampo(centesimi: number): string {
  const e = Math.floor(centesimi / 100);
  const c = centesimi % 100;
  return c === 0 ? String(e) : `${e},${String(c).padStart(2, '0')}`;
}
