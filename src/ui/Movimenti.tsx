import { useMemo, useState } from 'preact/hooks';
import { formatGiorno, nomeMese, oggi, spostaMese, aggiungiGiorni } from '../logic/date.ts';
import { trovaDoppione } from '../logic/doppioni.ts';
import { totaliPeriodo } from '../logic/riepilogo.ts';
import { formatEuro, importoPerCampo, leggiImporto } from '../logic/soldi.ts';
import { coloreDa, nuovoId, type Dati, type Movimento, type Tipo } from '../logic/tipi.ts';
import { elimina, salva, salvaMovimento, useDati } from '../store.ts';
import { chiedi, chiediTesto, Euro, FoglioBase, Pallino, Segmenti, useNav, Vuoto } from './comuni.tsx';
import { Avvisi } from './Avvisi.tsx';

export type Filtro = 'tutti' | 'spesa' | 'entrata';

export function Movimenti({ mese, cambiaMese, filtro, cambiaFiltro }: {
  mese: string; cambiaMese: (m: string) => void; filtro: Filtro; cambiaFiltro: (f: Filtro) => void;
}) {
  const d = useDati();
  const nav = useNav();
  const conti = useMemo(() => new Map(d.conti.map((c) => [c.id, c])), [d.conti]);
  const cat = useMemo(() => new Map(d.categorie.map((c) => [c.id, c])), [d.categorie]);
  const delMese = useMemo(() => d.movimenti.filter((m) => m.data.startsWith(mese) && (filtro === 'tutti' || m.tipo === filtro))
    .sort((a, b) => b.data.localeCompare(a.data) || b.creato - a.creato), [d.movimenti, mese, filtro]);
  const t = useMemo(() => totaliPeriodo(d.movimenti, d.categorie, mese), [d.movimenti, d.categorie, mese]);

  const giorni: [string, Movimento[]][] = [];
  for (const m of delMese) {
    const ultimo = giorni[giorni.length - 1];
    if (ultimo && ultimo[0] === m.data) ultimo[1].push(m);
    else giorni.push([m.data, [m]]);
  }

  return (
    <section>
      <Avvisi />
      <div class="mese-nav">
        <button class="icona" onClick={() => cambiaMese(spostaMese(mese, -1))} aria-label="Mese prima">‹</button>
        <h1>{nomeMese(mese)}</h1>
        <button class="icona" onClick={() => cambiaMese(spostaMese(mese, 1))} aria-label="Mese dopo">›</button>
      </div>
      <div class="totalini">
        <div><small>Entrate</small><b class="piu">{formatEuro(t.entrate)}</b></div>
        <div><small>Spese</small><b class="meno">{formatEuro(t.spese)}</b></div>
        <div><small>Rimasto</small><b>{formatEuro(t.rimasto)}</b></div>
      </div>
      {t.risparmio > 0 && <p class="nota-centro">Messo da parte: {formatEuro(t.risparmio)}</p>}
      <Segmenti valore={filtro} cambia={cambiaFiltro} opzioni={[['tutti', 'Tutti'], ['spesa', 'Spese'], ['entrata', 'Entrate']]} />
      {giorni.length === 0 && (
        <Vuoto>{d.movimenti.length === 0
          ? 'Ancora nessun movimento. Tocca + per inserirne uno, oppure importa lo storico da «Altro».'
          : filtro === 'tutti' ? 'Nessun movimento in questo mese.' : filtro === 'spesa' ? 'Nessuna spesa in questo mese.' : 'Nessuna entrata in questo mese.'}</Vuoto>
      )}
      {giorni.map(([giorno, lista]) => (
        <div class="giorno" key={giorno}>
          <h3>{formatGiorno(giorno)}</h3>
          <ul class="lista">
            {lista.map((m) => {
              const c = m.categoriaId ? cat.get(m.categoriaId) : undefined;
              const titolo = m.tipo === 'trasferimento'
                ? `${conti.get(m.contoId)?.nome ?? '?'} → ${conti.get(m.contoDestId ?? '')?.nome ?? '?'}`
                : c?.nome ?? 'Senza categoria';
              return (
                <li key={m.id}>
                  <button class="riga" onClick={() => nav.apri({ tipo: 'movimento', movimento: m })}>
                    {m.tipo === 'trasferimento' ? <span class="pallino tr">⇄</span> : <Pallino colore={c?.colore} />}
                    <span class="riga-testo">
                      <span>{titolo}</span>
                      <small>{m.tipo === 'trasferimento' ? 'Trasferimento' : conti.get(m.contoId)?.nome}
                        {m.nota ? ` · ${m.nota}` : ''}</small>
                    </span>
                    <span class={m.tipo === 'entrata' ? 'piu' : m.tipo === 'spesa' ? 'meno' : ''}>
                      <Euro c={m.importo} segno={m.tipo === 'entrata' ? '+' : m.tipo === 'spesa' ? '-' : undefined} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

function categoriePerUso(d: Dati, tipo: 'spesa' | 'entrata') {
  const uso = new Map<string, number>();
  for (const m of d.movimenti) if (m.categoriaId) uso.set(m.categoriaId, (uso.get(m.categoriaId) ?? 0) + 1);
  return d.categorie.filter((c) => c.tipo === tipo)
    .sort((a, b) => (uso.get(b.id) ?? 0) - (uso.get(a.id) ?? 0) || a.nome.localeCompare(b.nome));
}

export function FormMovimento({ iniziale, tipoIniziale }: { iniziale?: Movimento; tipoIniziale?: Tipo }) {
  const d = useDati();
  const nav = useNav();
  const [tipo, setTipo] = useState<Tipo>(iniziale?.tipo ?? tipoIniziale ?? 'spesa');
  const [testo, setTesto] = useState(iniziale ? importoPerCampo(iniziale.importo) : '');
  const [data, setData] = useState(iniziale?.data ?? oggi());
  const contiAttivi = d.conti.filter((c) => !c.archiviato || c.id === iniziale?.contoId || c.id === iniziale?.contoDestId);
  const contoBase = d.conti.some((c) => c.id === d.impostazioni.ultimoContoId) ? d.impostazioni.ultimoContoId : contiAttivi[0]?.id;
  const [contoId, setContoId] = useState(iniziale?.contoId ?? contoBase);
  const [categoriaId, setCategoriaId] = useState(iniziale?.categoriaId);
  const [destId, setDestId] = useState(iniziale?.contoDestId);
  const [nota, setNota] = useState(iniziale?.nota ?? '');
  const [tutte, setTutte] = useState(false);

  const tipoCat = tipo === 'entrata' ? 'entrata' : 'spesa';
  const categorie = useMemo(() => categoriePerUso(d, tipoCat), [d.movimenti, d.categorie, tipoCat]);
  const importo = leggiImporto(testo);
  const tr = tipo === 'trasferimento';

  const errore = !importo ? (testo ? 'Importo non valido' : 'Scrivi l\'importo')
    : !contoId ? 'Scegli il conto'
    : tr ? (!destId ? 'Scegli il conto di arrivo' : destId === contoId ? 'I due conti devono essere diversi' : null)
    : !categoriaId ? 'Scegli la categoria' : null;

  const bozza = { tipo, data, importo: importo ?? 0, contoId: contoId ?? '',
    categoriaId: tr ? undefined : categoriaId, contoDestId: tr ? destId : undefined };
  const doppione = !errore ? trovaDoppione(d.movimenti, bozza, iniziale?.id) : undefined;

  function cambiaTipo(t: Tipo) {
    setTipo(t);
    if (categoriaId && d.categorie.find((c) => c.id === categoriaId)?.tipo !== (t === 'entrata' ? 'entrata' : 'spesa')) {
      setCategoriaId(undefined);
    }
  }

  async function nuovaCategoria() {
    const nome = await chiediTesto(tipo === 'entrata' ? 'Nome della nuova categoria di entrata' : 'Nome della nuova categoria di spesa');
    if (!nome) return;
    const c = { id: nuovoId(), nome, tipo: tipoCat, colore: coloreDa(d.categorie.length), risparmio: false } as const;
    await salva('categorie', c);
    setCategoriaId(c.id);
  }

  async function nuovoConto() {
    const nome = await chiediTesto('Nome del nuovo conto (per esempio: Contanti)');
    if (!nome) return;
    const c = { id: nuovoId(), nome, saldoIniziale: 0 };
    await salva('conti', c);
    setContoId(c.id);
  }

  async function conferma() {
    if (errore || !importo || !contoId) return;
    const m: Movimento = {
      id: iniziale?.id ?? nuovoId(), tipo, data, importo, contoId,
      categoriaId: tr ? undefined : categoriaId, contoDestId: tr ? destId : undefined,
      nota: nota.trim() || undefined, origine: iniziale?.origine ?? 'manuale', fissaId: iniziale?.fissaId,
      creato: iniziale?.creato ?? Date.now(),
    };
    await salvaMovimento(m);
    nav.chiudi();
    nav.avviso(iniziale ? 'Movimento aggiornato' : 'Movimento salvato');
  }

  async function cancella() {
    if (!iniziale || !await chiedi('Eliminare questo movimento?', 'Elimina', true)) return;
    await elimina('movimenti', iniziale.id);
    nav.chiudi();
    nav.avviso('Movimento eliminato');
  }

  const visibili = tutte ? categorie : categorie.slice(0, 12);
  const sceltaFuori = categoriaId && !visibili.some((c) => c.id === categoriaId)
    ? categorie.find((c) => c.id === categoriaId) : undefined;

  const chipConti = (scelto: string | undefined, scegli: (id: string) => void, escludi?: string) => (
    <div class="chips">
      {contiAttivi.filter((c) => c.id !== escludi).map((c) => (
        <button key={c.id} class={'chip' + (c.id === scelto ? ' scelto' : '')} onClick={() => scegli(c.id)}>{c.nome}</button>
      ))}
      <button class="chip nuovo" onClick={nuovoConto}>+ Conto</button>
    </div>
  );

  return (
    <FoglioBase titolo={iniziale ? 'Modifica movimento' : 'Nuovo movimento'} chiudi={nav.chiudi}>
      <Segmenti valore={tipo} cambia={cambiaTipo}
        opzioni={[['spesa', 'Spesa'], ['entrata', 'Entrata'], ['trasferimento', 'Trasferimento']]} />
      <label class="campo-importo">
        <span>€</span>
        <input data-fuoco inputMode="decimal" placeholder="0,00" value={testo} aria-label="Importo"
          onInput={(e) => setTesto(e.currentTarget.value)} />
      </label>

      <h4>{tr ? 'Da' : 'Conto'}</h4>
      {chipConti(contoId, setContoId)}

      {tr ? (
        <>
          <h4>A</h4>
          {chipConti(destId, setDestId, contoId)}
        </>
      ) : (
        <>
          <h4>Categoria</h4>
          <div class="chips">
            {[...visibili, ...(sceltaFuori ? [sceltaFuori] : [])].map((c) => (
              <button key={c.id} class={'chip' + (c.id === categoriaId ? ' scelto' : '')}
                style={{ '--colore': c.colore }} onClick={() => setCategoriaId(c.id)}>
                <Pallino colore={c.colore} />{c.nome}
              </button>
            ))}
            {categorie.length > 12 && !tutte && <button class="chip nuovo" onClick={() => setTutte(true)}>Altre…</button>}
            <button class="chip nuovo" onClick={nuovaCategoria}>+ Categoria</button>
          </div>
        </>
      )}

      <div class="riga-campi">
        <label>Data
          <input type="date" value={data} onInput={(e) => e.currentTarget.value && setData(e.currentTarget.value)} />
        </label>
        <div class="chips stretti">
          <button class={'chip' + (data === oggi() ? ' scelto' : '')} onClick={() => setData(oggi())}>Oggi</button>
          <button class={'chip' + (data === aggiungiGiorni(oggi(), -1) ? ' scelto' : '')}
            onClick={() => setData(aggiungiGiorni(oggi(), -1))}>Ieri</button>
        </div>
      </div>
      <label>Nota (facoltativa)
        <input value={nota} maxLength={120} onInput={(e) => setNota(e.currentTarget.value)} />
      </label>

      {doppione && (
        <p class="attenzione" role="alert">
          Possibile doppione: c'è già un movimento uguale (stesso giorno, conto, {tr ? 'conto di arrivo' : 'categoria'} e importo).
          Salva solo se è davvero un secondo movimento.
        </p>
      )}
      <div class="azioni">
        {iniziale && <button class="secondario pericolo" onClick={cancella}>Elimina</button>}
        <button class="primario" disabled={!!errore} onClick={conferma}>
          {errore ?? (doppione ? 'Salva comunque' : 'Salva')}
        </button>
      </div>
    </FoglioBase>
  );
}
