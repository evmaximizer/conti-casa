// Tipi dei dati salvati sul dispositivo. Gli importi sono SEMPRE in centesimi interi.

export type Tipo = 'spesa' | 'entrata' | 'trasferimento';
export type TipoCategoria = 'spesa' | 'entrata';
export type Cadenza = 'mensile' | 'bimestrale' | 'trimestrale' | 'semestrale' | 'annuale';

export interface Conto {
  id: string;
  nome: string;
  saldoIniziale: number;
  archiviato?: boolean;
}

export interface Categoria {
  id: string;
  nome: string;
  tipo: TipoCategoria;
  colore: string;
  /** Accantonamento: si conta a parte, non come spesa. */
  risparmio: boolean;
}

export interface Movimento {
  id: string;
  tipo: Tipo;
  /** Data locale in formato aaaa-mm-gg. */
  data: string;
  importo: number;
  contoId: string;
  categoriaId?: string;
  /** Solo per i trasferimenti: conto di arrivo. */
  contoDestId?: string;
  nota?: string;
  origine?: 'storico' | 'manuale' | 'fissa';
  fissaId?: string;
  creato: number;
}

export interface Fissa {
  id: string;
  nome: string;
  importo: number;
  cadenza: Cadenza;
  /** Prima scadenza (aaaa-mm-gg): le successive cadono nello stesso giorno del mese. */
  primaScadenza: string;
  /** Ultimo giorno utile: nessuna rata dopo questa data. */
  fine?: string;
  contoId: string;
  categoriaId: string;
  /** Quota che mi viene rimborsata a ogni rata (centesimi). */
  rimborso: number;
  /** Se c'è, registrando la rata si crea anche l'entrata del rimborso in questa categoria. */
  categoriaRimborsoId?: string;
  /** Scadenza dell'ultima rata registrata o saltata. */
  ultimaPagata?: string;
  archiviata?: boolean;
}

export interface Versamento {
  id: string;
  data: string;
  importo: number;
}

export interface Obiettivo {
  id: string;
  nome: string;
  target: number;
  creato: string;
  versamenti: Versamento[];
}

export interface Impostazioni {
  ultimaCopia?: number;
  ultimoContoId?: string;
  giorniAvviso: number;
}

export interface Dati {
  conti: Conto[];
  categorie: Categoria[];
  movimenti: Movimento[];
  fisse: Fissa[];
  obiettivi: Obiettivo[];
  impostazioni: Impostazioni;
}

export const IMPOSTAZIONI_INIZIALI: Impostazioni = { giorniAvviso: 7 };

export function datiVuoti(): Dati {
  return { conti: [], categorie: [], movimenti: [], fisse: [], obiettivi: [], impostazioni: { ...IMPOSTAZIONI_INIZIALI } };
}

export function nuovoId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export const PALETTE = [
  '#e4572e', '#f3a712', '#29a19c', '#4f6dd6', '#a05195', '#6aaa3a', '#d45087',
  '#2f8fd8', '#c17c1f', '#7a5cff', '#3aa776', '#e86a92', '#8a8f2c', '#5c7287',
];

export function coloreDa(i: number): string {
  return PALETTE[((i % PALETTE.length) + PALETTE.length) % PALETTE.length];
}
