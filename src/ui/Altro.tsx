import { useState } from 'preact/hooks';
import { creaCopia, csvMovimenti, leggiCopia, riconosciFile } from '../logic/backup.ts';
import { contaGruppiDoppioni } from '../logic/doppioni.ts';
import { formatData, oggi } from '../logic/date.ts';
import { saldi } from '../logic/riepilogo.ts';
import { formatEuro, importoPerCampo, leggiImporto } from '../logic/soldi.ts';
import { nuovoId, type Conto, type Dati } from '../logic/tipi.ts';
import {
  cancellaTutto, elimina, haStorico, importaStorico, impostazioni, ripristina, salva, useDati,
} from '../store.ts';
import { chiedi, FoglioBase, scarica, scegliFile, useNav } from './comuni.tsx';

export async function esportaCopia(d: Dati, avviso: (t: string) => void) {
  scarica(`conti-casa-copia-${oggi()}.json`, JSON.stringify(creaCopia(d)), 'application/json');
  await impostazioni({ ultimaCopia: Date.now() });
  avviso('Copia scaricata: conservala fuori dal telefono (per esempio sul computer).');
}

function leggiJson(testo: string): unknown {
  try {
    return JSON.parse(testo);
  } catch {
    throw new Error('Il file non è un JSON valido.');
  }
}

export function Altro() {
  const d = useDati();
  const nav = useNav();
  const [esito, setEsito] = useState('');
  const s = saldi(d.conti, d.movimenti);

  async function importa() {
    setEsito('');
    try {
      const testo = await scegliFile();
      if (testo === null) return;
      const json = leggiJson(testo);
      const tipo = riconosciFile(json);
      if (tipo === 'copia') {
        setEsito('Questo file è una copia di sicurezza: usa «Ripristina da una copia».');
        return;
      }
      if (tipo !== 'storico') throw new Error('Il file non sembra uno storico (rows.json).');
      let sostituisci = false;
      if (haStorico()) {
        sostituisci = await chiedi('Hai già importato uno storico. Vuoi sostituirlo con questo file?\n\nOK = sostituisci lo storico (i movimenti inseriti a mano restano).\nAnnulla = non importare.');
        if (!sostituisci) return;
      }
      const e = await importaStorico(json, sostituisci);
      const doppi = contaGruppiDoppioni(e.movimenti);
      setEsito(`Importati ${e.movimenti.length} movimenti su ${e.righe} righe` +
        (e.scartate ? ` (${e.scartate} righe scartate perché non valide)` : '') +
        `. Nuovi conti: ${e.contiNuovi.length}, nuove categorie: ${e.categorieNuove.length}.` +
        (doppi ? ` Nello storico ci sono ${doppi} gruppi di movimenti identici: sono stati tenuti tutti.` : ''));
    } catch (err) {
      setEsito((err as Error).message);
    }
  }

  async function ripristinaCopia() {
    setEsito('');
    try {
      const testo = await scegliFile();
      if (testo === null) return;
      const nuovi = leggiCopia(leggiJson(testo));
      if (!await chiedi(`Ripristinare la copia? Tutti i dati attuali su questo telefono vengono sostituiti da quelli della copia (${nuovi.movimenti.length} movimenti).`)) return;
      await ripristina(nuovi);
      setEsito('Copia ripristinata.');
    } catch (err) {
      setEsito((err as Error).message);
    }
  }

  async function azzera() {
    if (!await chiedi('Cancellare TUTTI i dati da questo telefono? Non si può annullare.', 'Cancella', true)) return;
    if (!await chiedi('Sicuro? Se non hai una copia di sicurezza, i dati sono persi.', 'Cancella tutto', true)) return;
    await cancellaTutto();
    setEsito('Dati cancellati.');
  }

  return (
    <section>
      <h1 class="titolo">Altro</h1>

      <div class="blocco">
        <h3>Conti <button class="piccolo" onClick={() => nav.apri({ tipo: 'conto' })}>+ Nuovo</button></h3>
        <ul class="lista">
          {d.conti.map((c) => (
            <li key={c.id}>
              <button class={'riga' + (c.archiviato ? ' spenta' : '')} onClick={() => nav.apri({ tipo: 'conto', conto: c })}>
                <span class="riga-testo"><span>{c.nome}</span>{c.archiviato && <small>Archiviato</small>}</span>
                <span class={(s.get(c.id) ?? 0) < 0 ? 'meno' : ''}>{formatEuro(s.get(c.id) ?? 0)}</span>
              </button>
            </li>
          ))}
        </ul>
        {d.conti.length > 0 && <p class="nota">Se un saldo non torna con la banca, tocca il conto e scrivi il saldo vero: l'app sistema il punto di partenza e tiene tutti i movimenti.</p>}
      </div>

      <div class="blocco">
        <h3>Copia di sicurezza</h3>
        <p class="nota">I dati stanno solo su questo telefono. {d.impostazioni.ultimaCopia
          ? `Ultima copia: ${formatData(oggi(new Date(d.impostazioni.ultimaCopia)))}.`
          : 'Non hai ancora fatto nessuna copia.'}</p>
        <div class="bottoni">
          <button class="primario" onClick={() => esportaCopia(d, nav.avviso)}>Esporta copia (JSON)</button>
          <button class="secondario" onClick={() => scarica(`conti-casa-movimenti-${oggi()}.csv`, csvMovimenti(d), 'text/csv;charset=utf-8')}>
            Esporta movimenti (CSV)</button>
          <button class="secondario" onClick={ripristinaCopia}>Ripristina da una copia</button>
        </div>
      </div>

      <div class="blocco">
        <h3>Importa lo storico</h3>
        <p class="nota">Scegli il file <b>rows.json</b> con i movimenti della vecchia app. Conti e categorie si creano da soli; poi puoi rinominarli e, nella scheda Categorie, cambiare i colori e segnare quelle «risparmio». Se lo importi di nuovo e scegli di sostituirlo, i conti e le categorie rimasti vuoti spariscono.</p>
        <div class="bottoni"><button class="secondario" onClick={importa}>Scegli il file dello storico</button></div>
      </div>

      {esito && <p class="esito" role="status">{esito}</p>}

      <div class="blocco">
        <h3>Avvisi</h3>
        <label>Avvisami delle rate con quanti giorni di anticipo
          <input type="number" min={0} max={60} value={d.impostazioni.giorniAvviso}
            onChange={(e) => impostazioni({ giorniAvviso: Math.max(0, Math.min(60, Number(e.currentTarget.value) || 0)) })} />
        </label>
      </div>

      <div class="blocco">
        <h3>Informazioni</h3>
        <p class="nota">Conti di casa {import.meta.env.VITE_VERSIONE ?? ''}: niente pubblicità, niente account, nessun dato inviato in rete. Tutto resta in questo telefono finché non esporti una copia.</p>
        <div class="bottoni"><button class="secondario pericolo" onClick={azzera}>Cancella tutti i dati</button></div>
      </div>
    </section>
  );
}

export function FormConto({ iniziale }: { iniziale?: Conto }) {
  const d = useDati();
  const nav = useNav();
  const [nome, setNome] = useState(iniziale?.nome ?? '');
  // Si scrive il saldo di adesso; sotto si salva il punto di partenza (saldo attuale − movimenti registrati).
  const movimentiNetti = iniziale ? saldi([{ ...iniziale, saldoIniziale: 0 }], d.movimenti).get(iniziale.id) ?? 0 : 0;
  const attuale = (iniziale?.saldoIniziale ?? 0) + movimentiNetti;
  const [saldo, setSaldo] = useState(attuale ? importoPerCampo(Math.abs(attuale)) : '');
  const [negativo, setNegativo] = useState(attuale < 0);
  const [archiviato, setArchiviato] = useState(!!iniziale?.archiviato);
  const usato = iniziale && (d.movimenti.some((m) => m.contoId === iniziale.id || m.contoDestId === iniziale.id)
    || d.fisse.some((f) => f.contoId === iniziale.id));
  const doppio = d.conti.some((c) => c.nome.toLowerCase() === nome.trim().toLowerCase() && c.id !== iniziale?.id);
  const valore = saldo.trim() ? leggiImporto(saldo) : 0;
  const errore = !nome.trim() ? 'Scrivi il nome' : doppio ? 'Esiste già un conto con questo nome'
    : valore === null ? 'Saldo non valido' : null;

  async function conferma() {
    if (errore || valore === null) return;
    await salva('conti', { id: iniziale?.id ?? nuovoId(), nome: nome.trim(), saldoIniziale: (negativo ? -valore : valore) - movimentiNetti,
      archiviato: archiviato || undefined });
    nav.chiudi();
  }
  async function cancella() {
    if (!iniziale || !await chiedi(`Eliminare il conto «${iniziale.nome}»?`, 'Elimina', true)) return;
    await elimina('conti', iniziale.id);
    nav.chiudi();
  }

  return (
    <FoglioBase titolo={iniziale ? 'Modifica conto' : 'Nuovo conto'} chiudi={nav.chiudi}>
      <label>Nome<input data-fuoco value={nome} maxLength={40} onInput={(e) => setNome(e.currentTarget.value)} /></label>
      <div class="riga-campi">
        <label>Saldo attuale (€)<input inputMode="decimal" value={saldo} placeholder="0"
          onInput={(e) => setSaldo(e.currentTarget.value)} /></label>
        <label class="spunta"><input type="checkbox" checked={negativo} onChange={(e) => setNegativo(e.currentTarget.checked)} />In rosso</label>
      </div>
      {iniziale && movimentiNetti !== 0 && <p class="nota">Scrivi il saldo che vedi oggi in banca (o in tasca): i movimenti restano tutti com'erano.</p>}
      {iniziale && (
        <label class="spunta"><input type="checkbox" checked={archiviato} onChange={(e) => setArchiviato(e.currentTarget.checked)} />
          Archiviato (non compare più quando inserisci un movimento)</label>
      )}
      {usato && <p class="nota">Questo conto ha dei movimenti: si può rinominare o archiviare, non eliminare.</p>}
      <div class="azioni">
        {iniziale && !usato && <button class="secondario pericolo" onClick={cancella}>Elimina</button>}
        <button class="primario" disabled={!!errore} onClick={conferma}>{errore ?? 'Salva'}</button>
      </div>
    </FoglioBase>
  );
}
