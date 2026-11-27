import { useState } from 'preact/hooks';
import { creaCopia, csvMovimenti, leggiCopia, riconosciFile } from '../logic/backup.ts';
import { contaGruppiDoppioni } from '../logic/doppioni.ts';
import { formatData, oggi } from '../logic/date.ts';
import { saldi } from '../logic/riepilogo.ts';
import { formatEuro, importoPerCampo, leggiImporto } from '../logic/soldi.ts';
import { coloreDa, nuovoId, PALETTE, type Categoria, type Conto, type Dati } from '../logic/tipi.ts';
import {
  cancellaTutto, elimina, haStorico, importaStorico, impostazioni, ripristina, salva, useDati,
} from '../store.ts';
import { FoglioBase, Pallino, scarica, scegliFile, useNav } from './comuni.tsx';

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
  const spese = d.categorie.filter((c) => c.tipo === 'spesa').sort((a, b) => a.nome.localeCompare(b.nome));
  const entrate = d.categorie.filter((c) => c.tipo === 'entrata').sort((a, b) => a.nome.localeCompare(b.nome));

  async function importa() {
    setEsito('');
    try {
      const testo = await scegliFile('.json,application/json');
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
        sostituisci = confirm('Hai già importato uno storico. Vuoi sostituirlo con questo file?\n\nOK = sostituisci lo storico (i movimenti inseriti a mano restano).\nAnnulla = non importare.');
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
      const testo = await scegliFile('.json,application/json');
      if (testo === null) return;
      const nuovi = leggiCopia(leggiJson(testo));
      if (!confirm(`Ripristinare la copia? Tutti i dati attuali su questo telefono vengono sostituiti da quelli della copia (${nuovi.movimenti.length} movimenti).`)) return;
      await ripristina(nuovi);
      setEsito('Copia ripristinata.');
    } catch (err) {
      setEsito((err as Error).message);
    }
  }

  async function azzera() {
    if (!confirm('Cancellare TUTTI i dati da questo telefono? Non si può annullare.')) return;
    if (!confirm('Sicuro? Se non hai una copia di sicurezza, i dati sono persi.')) return;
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
        {d.conti.length > 0 && <p class="nota">Il saldo parte dal «saldo iniziale» del conto e somma tutti i movimenti registrati.</p>}
      </div>

      <div class="blocco">
        <h3>Categorie <button class="piccolo" onClick={() => nav.apri({ tipo: 'categoria' })}>+ Nuova</button></h3>
        <h4>Spese</h4>
        <div class="chips">
          {spese.map((c) => (
            <button key={c.id} class="chip" onClick={() => nav.apri({ tipo: 'categoria', categoria: c })}>
              <Pallino colore={c.colore} />{c.nome}{c.risparmio ? ' · risparmio' : ''}
            </button>
          ))}
        </div>
        <h4>Entrate</h4>
        <div class="chips">
          {entrate.map((c) => (
            <button key={c.id} class="chip" onClick={() => nav.apri({ tipo: 'categoria', categoria: c })}>
              <Pallino colore={c.colore} />{c.nome}
            </button>
          ))}
        </div>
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
        <p class="nota">Scegli il file <b>rows.json</b> con i movimenti della vecchia app. Conti e categorie si creano da soli; poi puoi rinominarli, cambiare i colori e segnare le categorie «risparmio».</p>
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
  const [saldo, setSaldo] = useState(iniziale?.saldoIniziale ? importoPerCampo(Math.abs(iniziale.saldoIniziale)) : '');
  const [negativo, setNegativo] = useState((iniziale?.saldoIniziale ?? 0) < 0);
  const [archiviato, setArchiviato] = useState(!!iniziale?.archiviato);
  const usato = iniziale && (d.movimenti.some((m) => m.contoId === iniziale.id || m.contoDestId === iniziale.id)
    || d.fisse.some((f) => f.contoId === iniziale.id));
  const doppio = d.conti.some((c) => c.nome.toLowerCase() === nome.trim().toLowerCase() && c.id !== iniziale?.id);
  const valore = saldo.trim() ? leggiImporto(saldo) : 0;
  const errore = !nome.trim() ? 'Scrivi il nome' : doppio ? 'Esiste già un conto con questo nome'
    : valore === null ? 'Saldo non valido' : null;

  async function conferma() {
    if (errore || valore === null) return;
    await salva('conti', { id: iniziale?.id ?? nuovoId(), nome: nome.trim(), saldoIniziale: negativo ? -valore : valore,
      archiviato: archiviato || undefined });
    nav.chiudi();
  }
  async function cancella() {
    if (!iniziale || !confirm(`Eliminare il conto «${iniziale.nome}»?`)) return;
    await elimina('conti', iniziale.id);
    nav.chiudi();
  }

  return (
    <FoglioBase titolo={iniziale ? 'Modifica conto' : 'Nuovo conto'} chiudi={nav.chiudi}>
      <label>Nome<input data-fuoco value={nome} maxLength={40} onInput={(e) => setNome(e.currentTarget.value)} /></label>
      <div class="riga-campi">
        <label>Saldo iniziale (€)<input inputMode="decimal" value={saldo} placeholder="0"
          onInput={(e) => setSaldo(e.currentTarget.value)} /></label>
        <label class="spunta"><input type="checkbox" checked={negativo} onChange={(e) => setNegativo(e.currentTarget.checked)} />In rosso</label>
      </div>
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

export function FormCategoria({ iniziale, tipoIniziale }: { iniziale?: Categoria; tipoIniziale?: 'spesa' | 'entrata' }) {
  const d = useDati();
  const nav = useNav();
  const [nome, setNome] = useState(iniziale?.nome ?? '');
  const [tipo, setTipo] = useState(iniziale?.tipo ?? tipoIniziale ?? 'spesa');
  const [colore, setColore] = useState(iniziale?.colore ?? coloreDa(d.categorie.length));
  const [risparmio, setRisparmio] = useState(!!iniziale?.risparmio);
  const usata = iniziale && (d.movimenti.some((m) => m.categoriaId === iniziale.id)
    || d.fisse.some((f) => f.categoriaId === iniziale.id || f.categoriaRimborsoId === iniziale.id));
  const doppia = d.categorie.some((c) => c.tipo === tipo && c.nome.toLowerCase() === nome.trim().toLowerCase() && c.id !== iniziale?.id);
  const errore = !nome.trim() ? 'Scrivi il nome' : doppia ? 'Esiste già una categoria con questo nome' : null;

  async function conferma() {
    if (errore) return;
    await salva('categorie', { id: iniziale?.id ?? nuovoId(), nome: nome.trim(), tipo, colore,
      risparmio: tipo === 'spesa' && risparmio });
    nav.chiudi();
  }
  async function cancella() {
    if (!iniziale || !confirm(`Eliminare la categoria «${iniziale.nome}»?`)) return;
    await elimina('categorie', iniziale.id);
    nav.chiudi();
  }

  return (
    <FoglioBase titolo={iniziale ? 'Modifica categoria' : 'Nuova categoria'} chiudi={nav.chiudi}>
      <label>Nome<input data-fuoco value={nome} maxLength={40} onInput={(e) => setNome(e.currentTarget.value)} /></label>
      {!iniziale && (
        <label>Tipo
          <select value={tipo} onChange={(e) => setTipo(e.currentTarget.value as 'spesa' | 'entrata')}>
            <option value="spesa">Spesa</option>
            <option value="entrata">Entrata</option>
          </select>
        </label>
      )}
      <h4>Colore</h4>
      <div class="colori">
        {PALETTE.map((c) => (
          <button key={c} class={'colore' + (c === colore ? ' scelto' : '')} style={{ background: c }}
            aria-label={`Colore ${c}`} onClick={() => setColore(c)} />
        ))}
      </div>
      {tipo === 'spesa' && (
        <label class="spunta"><input type="checkbox" checked={risparmio} onChange={(e) => setRisparmio(e.currentTarget.checked)} />
          È un accantonamento (risparmio): contalo a parte, non come spesa</label>
      )}
      {usata && <p class="nota">Questa categoria è usata: si può modificare, non eliminare.</p>}
      <div class="azioni">
        {iniziale && !usata && <button class="secondario pericolo" onClick={cancella}>Elimina</button>}
        <button class="primario" disabled={!!errore} onClick={conferma}>{errore ?? 'Salva'}</button>
      </div>
    </FoglioBase>
  );
}
