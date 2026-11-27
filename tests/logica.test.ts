// Test della logica con dati inventati. Nessun dato reale qui dentro.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { aggiungiMesi, daGMA, giorniTra, oggi, spostaMese } from '../src/logic/date.ts';
import { formatEuro, importoPerCampo, leggiImporto } from '../src/logic/soldi.ts';
import { eStorico, importaStorico, orfaniDopoSostituzione, separaValuta } from '../src/logic/storico.ts';
import { saldi, SENZA, totaliPerMese, totaliPeriodo } from '../src/logic/riepilogo.ts';
import { contaGruppiDoppioni, trovaDoppione } from '../src/logic/doppioni.ts';
import {
  allineaAOggi, avvisiFisse, costoNetto, mensileNetto, occorrenza, prossimaScadenza, rateRimanenti, registraRata, saltaRata,
} from '../src/logic/fisse.ts';
import { previsione } from '../src/logic/obiettivi.ts';
import { creaCopia, csvMovimenti, leggiCopia, riconosciFile } from '../src/logic/backup.ts';
import { datiVuoti, type Fissa, type Movimento } from '../src/logic/tipi.ts';

let contatore = 0;
const id = () => `id${++contatore}`;

// Storico finto: conti «Alfa» e «Beta», categorie inventate.
const STORICO = [
  { y: 2030, sec: 'Spese', d: '3/1/2030', fr: 'Alfa', to: 'Cibo finto', a: 10.1 },
  { y: 2030, sec: 'Spese', d: '3/1/2030', fr: 'Alfa', to: 'Cibo finto', a: 10.1 },
  { y: 2030, sec: 'Spese', d: '15/2/2030', fr: 'Beta', to: 'Svago finto', a: 0.2 },
  { y: 2030, sec: 'Spese', d: '20/2/2030', fr: 'Alfa', to: 'Accantonamento finto', a: 50 },
  { y: 2030, sec: 'Entrate', d: '1/1/2030', fr: 'Stipendio finto', to: 'Alfa', a: 1000.7 },
  { y: 2030, sec: 'Trasferimenti', d: '2/1/2030', fr: 'Alfa', to: 'Beta', a: 300 },
  { y: 2031, sec: 'Spese', d: '31/12/2031', fr: 'Beta', to: 'Cibo finto', a: 0.1 },
  { y: 2031, sec: 'Entrate', d: '1/1/2031', fr: 'Cibo finto', to: 'Beta', a: 5 },
];

test('date: conversione, mesi corti e giorni', () => {
  assert.equal(daGMA('3/1/2030'), '2030-01-03');
  assert.equal(daGMA('31/2/2030'), null);
  assert.equal(aggiungiMesi('2030-01-31', 1, 31), '2030-02-28');
  assert.equal(aggiungiMesi('2032-01-31', 1, 31), '2032-02-29');
  assert.equal(aggiungiMesi('2030-11-15', 3), '2031-02-15');
  assert.equal(spostaMese('2030-01', -1), '2029-12');
  assert.equal(giorniTra('2030-12-30', '2031-01-02'), 3);
  assert.equal(oggi(new Date(2030, 0, 5, 23, 59)), '2030-01-05');
});

test('importi: lettura con la virgola e formato italiano', () => {
  assert.equal(leggiImporto('12,50'), 1250);
  assert.equal(leggiImporto('12.5'), 1250);
  assert.equal(leggiImporto('1.234,56'), 123456);
  assert.equal(leggiImporto('1.234.567'), 123456700);
  assert.equal(leggiImporto('€ 8'), 800);
  assert.equal(leggiImporto('0,1'), 10);
  assert.equal(leggiImporto('0'), null);
  assert.equal(leggiImporto('abc'), null);
  assert.equal(leggiImporto('1,234'), null);
  assert.equal(importoPerCampo(1250), '12,50');
  assert.equal(importoPerCampo(800), '8');
  assert.match(formatEuro(123456), /1\.?234,56\s€/);
});

test('import storico: mappa conti e categorie e non deduplica', () => {
  assert.ok(eStorico(STORICO));
  const e = importaStorico(STORICO, { conti: [], categorie: [] }, id, 0);
  assert.equal(e.righe, 8);
  assert.equal(e.scartate, 0);
  assert.equal(e.movimenti.length, 8);
  assert.deepEqual(e.contiNuovi.map((c) => c.nome).sort(), ['Alfa', 'Beta']);
  // «Cibo finto» esiste come categoria di spesa e come categoria di entrata: due categorie distinte.
  const cibo = e.categorieNuove.filter((c) => c.nome === 'Cibo finto');
  assert.deepEqual(cibo.map((c) => c.tipo).sort(), ['entrata', 'spesa']);
  const entrata = e.movimenti.find((m) => m.tipo === 'entrata' && m.data === '2030-01-01')!;
  assert.equal(entrata.contoId, e.contiNuovi.find((c) => c.nome === 'Alfa')!.id);
  assert.equal(entrata.importo, 100070);
  const tr = e.movimenti.find((m) => m.tipo === 'trasferimento')!;
  assert.equal(tr.contoDestId, e.contiNuovi.find((c) => c.nome === 'Beta')!.id);
  assert.equal(contaGruppiDoppioni(e.movimenti), 1);

  // Righe non valide vengono scartate e contate.
  const brutto = importaStorico([{ sec: 'Spese', d: '99/1/2030', fr: 'A', to: 'B', a: 1 },
    { sec: 'Altro', d: '1/1/2030', fr: 'A', to: 'B', a: 1 }], { conti: [], categorie: [] }, id);
  assert.equal(brutto.scartate, 2);

  // Un secondo import riusa conti e categorie esistenti.
  const e2 = importaStorico(STORICO, { conti: e.contiNuovi, categorie: e.categorieNuove }, id);
  assert.equal(e2.contiNuovi.length, 0);
  assert.equal(e2.categorieNuove.length, 0);
});

test('import storico: importo in valuta estera in coda al nome del conto', () => {
  assert.deepEqual(separaValuta('Alfa 20 USD'), { nome: 'Alfa', valuta: '20 USD' });
  assert.deepEqual(separaValuta('Alfa 1.250,50 GBP'), { nome: 'Alfa', valuta: '1.250,50 GBP' });
  assert.deepEqual(separaValuta(' Alfa '), { nome: 'Alfa' });
  assert.deepEqual(separaValuta('Alfa 20 EUR'), { nome: 'Alfa 20 EUR' });
  assert.deepEqual(separaValuta('Conto 2'), { nome: 'Conto 2' });
  const righe = [
    { y: 2030, sec: 'Entrate', d: '1/3/2030', fr: 'Stipendio finto', to: 'Alfa', a: 10 },
    { y: 2030, sec: 'Entrate', d: '2/3/2030', fr: 'Stipendio finto', to: 'Alfa 20 USD', a: 18.4 },
    { y: 2030, sec: 'Entrate', d: '3/3/2030', fr: 'Stipendio finto', to: 'Alfa 105 USD', a: 96.6 },
  ];
  const e = importaStorico(righe, { conti: [], categorie: [] }, id, 0);
  assert.deepEqual(e.contiNuovi.map((c) => c.nome), ['Alfa']);
  assert.ok(e.movimenti.every((m) => m.contoId === e.contiNuovi[0].id));
  assert.equal(e.movimenti.reduce((t, m) => t + m.importo, 0), 12500);
  assert.equal(e.movimenti[1].nota, 'Importo originale 20 USD');
  assert.equal(e.movimenti[0].nota, undefined);
});

test('import storico sostituito: spariscono solo conti e categorie rimasti vuoti', () => {
  // Stato lasciato da un import vecchio: un conto in più con l'importo in valuta nel nome.
  const alfa = { id: 'alfa', nome: 'Alfa', saldoIniziale: 0 };
  const sbagliato = { id: 'sbagliato', nome: 'Alfa 20 USD', saldoIniziale: 0 };
  const amano = { id: 'amano', nome: 'Beta', saldoIniziale: 0 }; // creato a mano, vuoto: deve restare
  const stipendio = { id: 'stipendio', nome: 'Stipendio finto', tipo: 'entrata' as const, colore: '#000', risparmio: false };
  const base = { importo: 1840, data: '2030-03-02', origine: 'storico' as const, creato: 0 };
  const vecchi: Movimento[] = [
    { ...base, id: 'v1', tipo: 'entrata', contoId: sbagliato.id, categoriaId: stipendio.id },
    { ...base, id: 'v2', tipo: 'entrata', contoId: alfa.id, categoriaId: stipendio.id },
  ];
  const conti = [alfa, sbagliato, amano];
  const nuovo = importaStorico([
    { y: 2030, sec: 'Entrate', d: '2/3/2030', fr: 'Stipendio finto', to: 'Alfa 20 USD', a: 18.4 },
    { y: 2030, sec: 'Entrate', d: '2/3/2030', fr: 'Stipendio finto', to: 'Alfa', a: 18.4 },
  ], { conti, categorie: [stipendio] }, id, 0);
  assert.equal(nuovo.contiNuovi.length, 0);
  assert.ok(nuovo.movimenti.every((m) => m.contoId === alfa.id));
  const o = orfaniDopoSostituzione({ conti, categorie: [stipendio], fisse: [] }, vecchi, nuovo.movimenti);
  assert.deepEqual(o.conti, [sbagliato.id]);
  assert.deepEqual(o.categorie, []);
});

test('totali: risparmio a parte, trasferimenti esclusi, centesimi esatti', () => {
  const e = importaStorico(STORICO, { conti: [], categorie: [] }, id);
  const cat = e.categorieNuove.map((c) => (c.nome === 'Accantonamento finto' ? { ...c, risparmio: true } : c));
  const t = totaliPeriodo(e.movimenti, cat, '2030');
  assert.equal(t.entrate, 100070);
  assert.equal(t.spese, 1010 + 1010 + 20);
  assert.equal(t.risparmio, 5000);
  assert.equal(t.rimasto, 100070 - 2040 - 5000);
  // Senza categorie risparmio la somma delle spese è quella grezza dello storico.
  const lordo = totaliPeriodo(e.movimenti, e.categorieNuove, '2030');
  assert.equal(lordo.spese + lordo.risparmio, 7040);
  const mesi = totaliPerMese(e.movimenti, cat, 2030);
  assert.equal(mesi[0].spese, 2020);
  assert.equal(mesi[1].spese, 20);
  assert.equal(mesi[1].risparmio, 5000);
  assert.equal(totaliPeriodo(e.movimenti, cat, '2031').spese, 10);
  // Saldi: il trasferimento sposta soldi tra i conti ma non cambia il totale.
  const s = saldi(e.contiNuovi, e.movimenti);
  const totale = [...s.values()].reduce((a, b) => a + b, 0);
  assert.equal(totale, 100070 + 500 - 7040 - 10);
});

test('totali: movimenti senza categoria contano lo stesso, a parte per spese ed entrate', () => {
  const base = { data: '2030-05-01', contoId: 'a', creato: 0 };
  const mov: Movimento[] = [
    { ...base, id: 's1', tipo: 'spesa', importo: 700 },
    { ...base, id: 's2', tipo: 'spesa', importo: 300, categoriaId: 'c' },
    { ...base, id: 'e1', tipo: 'entrata', importo: 2000 },
  ];
  const t = totaliPeriodo(mov, [], '2030');
  assert.equal(t.spese, 1000);
  assert.equal(t.entrate, 2000);
  assert.equal(t.perCategoria.get(SENZA.spesa), 700);
  assert.equal(t.perCategoria.get(SENZA.entrata), 2000);
  assert.equal(t.perCategoria.get('c'), 300);
});

test('doppioni: stesso giorno, conto, categoria e importo', () => {
  const base: Movimento = { id: 'm1', tipo: 'spesa', data: '2030-05-01', importo: 999, contoId: 'c1',
    categoriaId: 'k1', creato: 0 };
  const lista = [base];
  assert.equal(trovaDoppione(lista, { ...base })?.id, 'm1');
  assert.equal(trovaDoppione(lista, { ...base, importo: 998 }), undefined);
  assert.equal(trovaDoppione(lista, { ...base, data: '2030-05-02' }), undefined);
  assert.equal(trovaDoppione(lista, { ...base, categoriaId: 'k2' }), undefined);
  assert.equal(trovaDoppione(lista, { ...base, contoId: 'c2' }), undefined);
  // Modificando un movimento non deve segnalare sé stesso.
  assert.equal(trovaDoppione(lista, base, 'm1'), undefined);
});

const RATA: Fissa = {
  id: 'f1', nome: 'Rata finta', importo: 30000, cadenza: 'mensile', primaScadenza: '2030-01-31',
  fine: '2030-04-30', contoId: 'c1', categoriaId: 'k1', rimborso: 15000, categoriaRimborsoId: 'k2',
};

test('fisse: scadenze a fine mese, data di fine e costo netto', () => {
  assert.equal(occorrenza(RATA, 1), '2030-02-28');
  assert.equal(occorrenza(RATA, 2), '2030-03-31');
  assert.equal(prossimaScadenza(RATA), '2030-01-31');
  assert.equal(rateRimanenti(RATA), 4);
  assert.equal(costoNetto(RATA), 15000);
  assert.equal(mensileNetto({ ...RATA, cadenza: 'trimestrale' }), 5000);

  const { fissa, movimenti } = registraRata(RATA, '2030-01-31', id, 0);
  assert.equal(fissa.ultimaPagata, '2030-01-31');
  assert.equal(prossimaScadenza(fissa), '2030-02-28');
  assert.equal(movimenti.length, 2);
  assert.equal(movimenti[0].tipo, 'spesa');
  assert.equal(movimenti[0].importo, 30000);
  assert.equal(movimenti[1].tipo, 'entrata');
  assert.equal(movimenti[1].importo, 15000);

  let f = fissa;
  for (let i = 0; i < 3; i++) f = saltaRata(f);
  assert.equal(prossimaScadenza(f), null);
  assert.equal(rateRimanenti(f), 0);
  assert.throws(() => registraRata(f, '2030-05-01', id));
  // Senza data di fine non finisce mai.
  assert.equal(rateRimanenti({ ...RATA, fine: undefined }), null);
});

test('fisse: una rata iniziata anni fa parte dalla prossima scadenza futura', () => {
  const vecchia = { ...RATA, primaScadenza: '2028-01-15', fine: '2031-12-15' };
  const f = allineaAOggi(vecchia, '2030-03-20');
  assert.equal(f.ultimaPagata, '2030-03-15');
  assert.equal(prossimaScadenza(f), '2030-04-15');
  assert.equal(rateRimanenti(f), 21);
  // Se scade proprio oggi, resta da pagare.
  assert.equal(prossimaScadenza(allineaAOggi(vecchia, '2030-03-15')), '2030-03-15');
  // Se inizia nel futuro non cambia nulla.
  assert.equal(allineaAOggi(vecchia, '2027-12-01').ultimaPagata, undefined);
  // Se è già finita, risultano pagate tutte.
  assert.equal(prossimaScadenza(allineaAOggi(vecchia, '2032-06-01')), null);
});

test('fisse: avvisi di scadenza, ultima rata e fine', () => {
  const senzaFine = { ...RATA, id: 'f2', fine: undefined };
  assert.deepEqual(avvisiFisse([senzaFine], '2030-01-20', 7), []);
  assert.equal(avvisiFisse([senzaFine], '2030-01-26', 7)[0].tipo, 'scadenza');
  assert.equal(avvisiFisse([senzaFine], '2030-02-02', 7)[0].tipo, 'scaduta');
  const quasiFinita = { ...RATA, ultimaPagata: '2030-03-31' };
  assert.equal(avvisiFisse([quasiFinita], '2030-04-10', 7)[0].tipo, 'ultima');
  const finita = { ...RATA, ultimaPagata: '2030-04-30' };
  assert.equal(avvisiFisse([finita], '2030-05-02', 7)[0].tipo, 'finita');
  assert.deepEqual(avvisiFisse([{ ...finita, archiviata: true }], '2030-05-02', 7), []);
});

test('obiettivo: percentuale e data prevista al ritmo attuale', () => {
  const o = { id: 'o1', nome: 'Viaggio finto', target: 120000, creato: '2030-01-01', versamenti: [
    { id: 'v1', data: '2030-01-10', importo: 10000 },
    { id: 'v2', data: '2030-02-10', importo: 10000 },
    { id: 'v3', data: '2030-03-10', importo: 10000 },
  ] };
  const p = previsione(o, '2030-03-20');
  assert.equal(p.versato, 30000);
  assert.equal(p.percentuale, 25);
  assert.equal(p.mediaMensile, 10000);
  assert.equal(p.mesiMancanti, 9);
  assert.equal(p.arrivo, '2030-12');
  assert.equal(previsione({ ...o, versamenti: [] }, '2030-03-20').arrivo, undefined);
  assert.equal(previsione({ ...o, target: 30000 }, '2030-03-20').raggiunto, true);
});

test('copia di sicurezza: andata e ritorno, CSV per Excel', () => {
  const d = datiVuoti();
  d.conti.push({ id: 'c1', nome: 'Conto; finto', saldoIniziale: 0 });
  d.categorie.push({ id: 'k1', nome: 'Spesa "finta"', tipo: 'spesa', colore: '#000000', risparmio: false });
  d.movimenti.push({ id: 'm1', tipo: 'spesa', data: '2030-01-02', importo: 123456, contoId: 'c1',
    categoriaId: 'k1', creato: 0 });
  const copia = JSON.parse(JSON.stringify(creaCopia(d)));
  assert.equal(riconosciFile(copia), 'copia');
  assert.equal(riconosciFile(STORICO), 'storico');
  assert.equal(riconosciFile({ altro: 1 }), 'sconosciuto');
  assert.deepEqual(leggiCopia(copia), d);
  assert.throws(() => leggiCopia({ formato: 'conti-casa-copia', versione: 1, dati: {} }), /danneggiata/);

  const csv = csvMovimenti(d);
  assert.ok(csv.startsWith('﻿'));
  const righe = csv.slice(1).trim().split('\r\n');
  assert.equal(righe[0], 'Data;Tipo;Conto;Categoria o conto di arrivo;Importo;Nota');
  assert.equal(righe[1], '2030-01-02;Spesa;"Conto; finto";"Spesa ""finta""";1234,56;');
});
