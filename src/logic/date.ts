// Date come stringhe aaaa-mm-gg, sempre locali. Niente toISOString(): in Italia sposterebbe il giorno.

export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio',
  'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export const MESI_BREVI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

const pad = (n: number) => String(n).padStart(2, '0');

export function isoDa(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function parti(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number);
  return [y, m, d];
}

export function oggi(adesso: Date = new Date()): string {
  return isoDa(adesso.getFullYear(), adesso.getMonth() + 1, adesso.getDate());
}

export function giorniNelMese(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function eDataValida(iso: string): boolean {
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!r) return false;
  const y = +r[1], m = +r[2], d = +r[3];
  return m >= 1 && m <= 12 && d >= 1 && d <= giorniNelMese(y, m);
}

/** "g/m/aaaa" → "aaaa-mm-gg" (null se non valida). */
export function daGMA(s: string): string | null {
  const r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s).trim());
  if (!r) return null;
  const iso = isoDa(+r[3], +r[2], +r[1]);
  return eDataValida(iso) ? iso : null;
}

/** Aggiunge n mesi; il giorno resta quello dato (o quello di partenza), portato a fine mese se serve. */
export function aggiungiMesi(iso: string, n: number, giorno?: number): string {
  const [y, m, d] = parti(iso);
  const tot = y * 12 + (m - 1) + n;
  const ny = Math.floor(tot / 12);
  const nm = tot - ny * 12 + 1;
  return isoDa(ny, nm, Math.min(giorno ?? d, giorniNelMese(ny, nm)));
}

function numeroGiorno(iso: string): number {
  const [y, m, d] = parti(iso);
  return Date.UTC(y, m - 1, d) / 86400000;
}

export function giorniTra(da: string, a: string): number {
  return numeroGiorno(a) - numeroGiorno(da);
}

export function aggiungiGiorni(iso: string, n: number): string {
  const t = new Date((numeroGiorno(iso) + n) * 86400000);
  return isoDa(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function formatData(iso: string): string {
  const [y, m, d] = parti(iso);
  return `${d} ${MESI_BREVI[m - 1]} ${y}`;
}

export function formatGiorno(iso: string): string {
  const [y, m, d] = parti(iso);
  const g = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${GIORNI[g]} ${d} ${MESI[m - 1]}`;
}

/** "aaaa-mm" → "novembre 2026". */
export function nomeMese(chiave: string): string {
  const [y, m] = chiave.split('-').map(Number);
  return `${MESI[m - 1]} ${y}`;
}

export function spostaMese(chiave: string, n: number): string {
  return aggiungiMesi(chiave + '-01', n).slice(0, 7);
}

/** Quando: "oggi", "domani", "fra 3 giorni", "3 giorni fa". */
export function quando(daOggi: number): string {
  if (daOggi === 0) return 'oggi';
  if (daOggi === 1) return 'domani';
  if (daOggi === -1) return 'ieri';
  return daOggi > 0 ? `fra ${daOggi} giorni` : `${-daOggi} giorni fa`;
}
