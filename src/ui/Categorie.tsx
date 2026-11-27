// Scheda Categorie: elenco, nuova, modifica ed eliminazione (spostando prima i movimenti).

import { useState } from 'preact/hooks';
import { coloreDa, nuovoId, PALETTE, type Categoria, type TipoCategoria } from '../logic/tipi.ts';
import { eliminaCategoria, salva, useDati } from '../store.ts';
import { chiedi, FoglioBase, Pallino, Segmenti, useNav, Vuoto } from './comuni.tsx';

export function Categorie({ tipo, cambiaTipo }: { tipo: TipoCategoria; cambiaTipo: (t: TipoCategoria) => void }) {
  const d = useDati();
  const nav = useNav();
  const uso = new Map<string, number>();
  for (const m of d.movimenti) if (m.categoriaId) uso.set(m.categoriaId, (uso.get(m.categoriaId) ?? 0) + 1);
  const lista = d.categorie.filter((c) => c.tipo === tipo).sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <section>
      <h1 class="titolo">Categorie</h1>
      <Segmenti valore={tipo} cambia={cambiaTipo} opzioni={[['spesa', 'Spese'], ['entrata', 'Entrate']]} />
      {lista.length === 0 ? <Vuoto>Nessuna categoria. Tocca + per aggiungerne una.</Vuoto> : (
        <ul class="lista">
          {lista.map((c) => (
            <li key={c.id}>
              <button class="riga" onClick={() => nav.apri({ tipo: 'categoria', categoria: c })}>
                <span class="riga-testo"><span><Pallino colore={c.colore} /> {c.nome}</span>
                  {c.risparmio && <small>Risparmio: contata a parte</small>}</span>
                <small>{uso.get(c.id) ?? 0} mov.</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p class="nota">Tocca una categoria per rinominarla, cambiarne il colore, segnarla come risparmio o eliminarla.</p>
    </section>
  );
}

export function FormCategoria({ iniziale, tipoIniziale }: { iniziale?: Categoria; tipoIniziale?: TipoCategoria }) {
  const d = useDati();
  const nav = useNav();
  const [nome, setNome] = useState(iniziale?.nome ?? '');
  const [tipo, setTipo] = useState<TipoCategoria>(iniziale?.tipo ?? tipoIniziale ?? 'spesa');
  const [colore, setColore] = useState(iniziale?.colore ?? coloreDa(d.categorie.length));
  const [risparmio, setRisparmio] = useState(!!iniziale?.risparmio);
  const [destinazione, setDestinazione] = useState('');
  const movimenti = iniziale ? d.movimenti.filter((m) => m.categoriaId === iniziale.id).length : 0;
  const fisse = iniziale ? d.fisse.filter((f) => f.categoriaId === iniziale.id || f.categoriaRimborsoId === iniziale.id).length : 0;
  const usata = movimenti + fisse > 0;
  const altre = d.categorie.filter((c) => c.tipo === tipo && c.id !== iniziale?.id).sort((a, b) => a.nome.localeCompare(b.nome));
  const doppia = d.categorie.some((c) => c.tipo === tipo && c.nome.toLowerCase() === nome.trim().toLowerCase() && c.id !== iniziale?.id);
  const errore = !nome.trim() ? 'Scrivi il nome' : doppia ? 'Esiste già una categoria con questo nome' : null;

  async function conferma() {
    if (errore) return;
    await salva('categorie', { id: iniziale?.id ?? nuovoId(), nome: nome.trim(), tipo, colore,
      risparmio: tipo === 'spesa' && risparmio });
    nav.chiudi();
  }
  async function cancella(versoId?: string) {
    if (!iniziale) return;
    const verso = versoId ? altre.find((c) => c.id === versoId) : undefined;
    const quanti = `${movimenti} movimenti${fisse ? ` e ${fisse} spese fisse` : ''}`;
    const testo = !usata ? `Eliminare la categoria «${iniziale.nome}»?`
      : verso ? `Spostare ${quanti} in «${verso.nome}» ed eliminare «${iniziale.nome}»?`
      : `Eliminare «${iniziale.nome}»?

I suoi ${quanti} restano, con «Senza categoria»: i totali non cambiano.`;
    try {
      if (!await chiedi(testo, 'Elimina', true)) return;
      await eliminaCategoria(iniziale.id, verso?.id);
      nav.chiudi();
      nav.avviso(`Categoria «${iniziale.nome}» eliminata`);
    } catch (err) {
      nav.avviso(`Non sono riuscito a eliminarla: ${(err as Error).message}`);
    }
  }

  return (
    <FoglioBase titolo={iniziale ? 'Modifica categoria' : 'Nuova categoria'} chiudi={nav.chiudi}>
      <label>Nome<input data-fuoco value={nome} maxLength={40} onInput={(e) => setNome(e.currentTarget.value)} /></label>
      {!iniziale && (
        <label>Tipo
          <select value={tipo} onChange={(e) => setTipo(e.currentTarget.value as TipoCategoria)}>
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
      <div class="azioni">
        <button class="primario" disabled={!!errore} onClick={conferma}>{errore ?? 'Salva'}</button>
      </div>
      {iniziale && (
        <div class="blocco">
          {usata && <p class="nota">La usano {movimenti} movimenti{fisse ? ` e ${fisse} spese fisse` : ''}. Se la elimini restano, con «Senza categoria».</p>}
          <div class="azioni">
            <button class="secondario pericolo" onClick={() => cancella()}>Elimina categoria</button>
          </div>
          {usata && altre.length > 0 && (
            <details class="sposta">
              <summary>Oppure sposta prima i movimenti in un'altra categoria</summary>
              <label>Sposta in
                <select value={destinazione} onChange={(e) => setDestinazione(e.currentTarget.value)}>
                  <option value="">Scegli una categoria…</option>
                  {altre.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </label>
              {destinazione && <button class="secondario" onClick={() => cancella(destinazione)}>Sposta ed elimina</button>}
            </details>
          )}
        </div>
      )}
    </FoglioBase>
  );
}
