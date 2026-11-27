import { useState } from 'preact/hooks';
import { formatData, giorniTra, oggi, quando } from '../logic/date.ts';
import { allineaAOggi, CADENZE, costoNetto, mensileNetto, prossimaScadenza, rateRimanenti } from '../logic/fisse.ts';
import { formatEuro, importoPerCampo, leggiImporto } from '../logic/soldi.ts';
import { nuovoId, type Cadenza, type Fissa } from '../logic/tipi.ts';
import { elimina, registra, salta, salva, useDati } from '../store.ts';
import { chiedi, FoglioBase, Pallino, useNav, Vuoto } from './comuni.tsx';

export function Fisse() {
  const d = useDati();
  const nav = useNav();
  const [mostraFinite, setMostraFinite] = useState(false);
  const cat = new Map(d.categorie.map((c) => [c.id, c]));
  const attive = d.fisse.filter((f) => !f.archiviata && prossimaScadenza(f) !== null)
    .sort((a, b) => prossimaScadenza(a)!.localeCompare(prossimaScadenza(b)!));
  const finite = d.fisse.filter((f) => f.archiviata || prossimaScadenza(f) === null);
  const alMese = attive.reduce((s, f) => s + mensileNetto(f), 0);

  return (
    <section>
      <h1 class="titolo">Spese fisse e rate</h1>
      {attive.length > 0 && (
        <p class="nota-centro">Costo netto: circa <b>{formatEuro(alMese)}</b> al mese</p>
      )}
      {!attive.length && <Vuoto>Nessuna spesa fissa. Tocca + per aggiungere un abbonamento, una bolletta o una rata.</Vuoto>}
      <ul class="lista schede-lista">
        {attive.map((f) => {
          const p = prossimaScadenza(f)!;
          const g = giorniTra(oggi(), p);
          const rr = rateRimanenti(f);
          return (
            <li key={f.id} class="carta">
              <button class="riga" onClick={() => nav.apri({ tipo: 'fissa', fissa: f })}>
                <Pallino colore={cat.get(f.categoriaId)?.colore} />
                <span class="riga-testo">
                  <span>{f.nome}</span>
                  <small>{CADENZE[f.cadenza].nome}{f.fine ? ` · fino al ${formatData(f.fine)}` : ''}
                    {rr !== null ? ` · ${rr === 1 ? 'ultima rata' : `${rr} rate rimaste`}` : ''}</small>
                </span>
                <span class="destra">
                  <b>{formatEuro(f.importo)}</b>
                  {f.rimborso > 0 && <small>netto {formatEuro(costoNetto(f))}</small>}
                </span>
              </button>
              <div class="carta-piede">
                <span class={g < 0 ? 'meno' : ''}>Prossima: {formatData(p)} ({quando(g)})</span>
                <span>
                  <button class="piccolo" onClick={async () => (await chiedi(`Saltare la rata del ${formatData(p)} senza registrarla?`, 'Salta')) && salta(f)}>Salta</button>
                  <button class="piccolo primario" onClick={() => nav.apri({ tipo: 'registra', fissa: f })}>Registra</button>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {finite.length > 0 && (
        <button class="link" onClick={() => setMostraFinite(!mostraFinite)}>
          {mostraFinite ? 'Nascondi' : 'Mostra'} finite e archiviate ({finite.length})
        </button>
      )}
      {mostraFinite && (
        <ul class="lista">
          {finite.map((f) => (
            <li key={f.id}>
              <button class="riga spenta" onClick={() => nav.apri({ tipo: 'fissa', fissa: f })}>
                <Pallino colore={cat.get(f.categoriaId)?.colore} />
                <span class="riga-testo"><span>{f.nome}</span>
                  <small>{f.archiviata ? 'Archiviata' : 'Finita'}{f.fine ? ` il ${formatData(f.fine)}` : ''}</small></span>
                <span>{formatEuro(f.importo)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function FormFissa({ iniziale }: { iniziale?: Fissa }) {
  const d = useDati();
  const nav = useNav();
  const conti = d.conti.filter((c) => !c.archiviato || c.id === iniziale?.contoId);
  const catSpesa = d.categorie.filter((c) => c.tipo === 'spesa').sort((a, b) => a.nome.localeCompare(b.nome));
  const catEntrata = d.categorie.filter((c) => c.tipo === 'entrata').sort((a, b) => a.nome.localeCompare(b.nome));
  const [nome, setNome] = useState(iniziale?.nome ?? '');
  const [importo, setImporto] = useState(iniziale ? importoPerCampo(iniziale.importo) : '');
  const [cadenza, setCadenza] = useState<Cadenza>(iniziale?.cadenza ?? 'mensile');
  const [prima, setPrima] = useState(iniziale?.primaScadenza ?? oggi());
  const [fine, setFine] = useState(iniziale?.fine ?? '');
  const [contoId, setContoId] = useState(iniziale?.contoId ?? d.impostazioni.ultimoContoId ?? conti[0]?.id ?? '');
  const [categoriaId, setCategoriaId] = useState(iniziale?.categoriaId ?? '');
  const [conRimborso, setConRimborso] = useState((iniziale?.rimborso ?? 0) > 0);
  const [rimborso, setRimborso] = useState(iniziale?.rimborso ? importoPerCampo(iniziale.rimborso) : '');
  const [catRimborso, setCatRimborso] = useState(iniziale?.categoriaRimborsoId ?? '');
  const [archiviata, setArchiviata] = useState(!!iniziale?.archiviata);

  const imp = leggiImporto(importo);
  const rimb = conRimborso ? leggiImporto(rimborso) : 0;
  const errore = !nome.trim() ? 'Scrivi il nome' : !imp ? 'Scrivi l\'importo'
    : !contoId ? 'Serve almeno un conto' : !categoriaId ? 'Scegli la categoria'
    : fine && fine < prima ? 'La fine è prima della prima scadenza'
    : conRimborso && (!rimb || rimb > imp) ? 'Quota rimborsata non valida' : null;

  async function conferma() {
    if (errore || !imp) return;
    const f: Fissa = {
      id: iniziale?.id ?? nuovoId(), nome: nome.trim(), importo: imp, cadenza, primaScadenza: prima,
      fine: fine || undefined, contoId, categoriaId, rimborso: rimb ?? 0,
      categoriaRimborsoId: conRimborso && catRimborso ? catRimborso : undefined,
      ultimaPagata: iniziale?.ultimaPagata,
      archiviata: archiviata || undefined,
    };
    // Nuova, o con la prima scadenza cambiata: le rate prima di oggi contano come già pagate.
    const cambiata = !iniziale || iniziale.primaScadenza !== prima || iniziale.cadenza !== cadenza;
    await salva('fisse', cambiata ? allineaAOggi(f, oggi()) : f);
    nav.chiudi();
    nav.avviso('Spesa fissa salvata');
  }

  async function cancella() {
    if (!iniziale || !await chiedi(`Eliminare «${iniziale.nome}»? I movimenti già registrati restano.`, 'Elimina', true)) return;
    await elimina('fisse', iniziale.id);
    nav.chiudi();
  }

  return (
    <FoglioBase titolo={iniziale ? 'Modifica spesa fissa' : 'Nuova spesa fissa'} chiudi={nav.chiudi}>
      <label>Nome<input data-fuoco value={nome} maxLength={60} placeholder="Per esempio: rata auto"
        onInput={(e) => setNome(e.currentTarget.value)} /></label>
      <div class="riga-campi">
        <label>Importo (€)<input inputMode="decimal" value={importo} placeholder="0,00"
          onInput={(e) => setImporto(e.currentTarget.value)} /></label>
        <label>Cadenza
          <select value={cadenza} onChange={(e) => setCadenza(e.currentTarget.value as Cadenza)}>
            {Object.entries(CADENZE).map(([k, v]) => <option value={k} key={k}>{v.nome}</option>)}
          </select>
        </label>
      </div>
      <div class="riga-campi">
        <label>Prima scadenza<input type="date" value={prima} onInput={(e) => e.currentTarget.value && setPrima(e.currentTarget.value)} /></label>
        <label>Data di fine (facoltativa)<input type="date" value={fine} onInput={(e) => setFine(e.currentTarget.value)} /></label>
      </div>
      {prima < oggi() && <p class="nota">Le rate prima di oggi si considerano già pagate (sono nello storico).</p>}
      <div class="riga-campi">
        <label>Conto
          <select value={contoId} onChange={(e) => setContoId(e.currentTarget.value)}>
            {conti.map((c) => <option value={c.id} key={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label>Categoria
          <select value={categoriaId} onChange={(e) => setCategoriaId(e.currentTarget.value)}>
            <option value="">Scegli…</option>
            {catSpesa.map((c) => <option value={c.id} key={c.id}>{c.nome}</option>)}
          </select>
        </label>
      </div>
      <label class="spunta">
        <input type="checkbox" checked={conRimborso} onChange={(e) => setConRimborso(e.currentTarget.checked)} />
        Una quota mi viene rimborsata
      </label>
      {conRimborso && (
        <div class="riquadro">
          <div class="riga-campi">
            <label>Quota rimborsata (€)<input inputMode="decimal" value={rimborso} placeholder="0,00"
              onInput={(e) => setRimborso(e.currentTarget.value)} /></label>
            <button class="secondario" disabled={!imp} onClick={() => imp && setRimborso(importoPerCampo(Math.round(imp / 2)))}>Metà</button>
          </div>
          {imp && rimb ? <p>Costo netto per te: <b>{formatEuro(Math.max(0, imp - rimb))}</b> a rata.</p> : null}
          <label>Quando registro la rata, aggiungi anche l'entrata del rimborso in:
            <select value={catRimborso} onChange={(e) => setCatRimborso(e.currentTarget.value)}>
              <option value="">Non aggiungere l'entrata</option>
              {catEntrata.map((c) => <option value={c.id} key={c.id}>{c.nome}</option>)}
            </select>
          </label>
        </div>
      )}
      {iniziale && (
        <label class="spunta">
          <input type="checkbox" checked={archiviata} onChange={(e) => setArchiviata(e.currentTarget.checked)} />
          Archiviata (non mostra più avvisi)
        </label>
      )}
      <div class="azioni">
        {iniziale && <button class="secondario pericolo" onClick={cancella}>Elimina</button>}
        <button class="primario" disabled={!!errore} onClick={conferma}>{errore ?? 'Salva'}</button>
      </div>
    </FoglioBase>
  );
}

export function FormRegistra({ fissa }: { fissa: Fissa }) {
  const d = useDati();
  const nav = useNav();
  const f = d.fisse.find((x) => x.id === fissa.id) ?? fissa;
  const p = prossimaScadenza(f);
  const [data, setData] = useState(p ?? oggi());
  const rimborsoAuto = f.rimborso > 0 && f.categoriaRimborsoId;

  async function conferma() {
    await registra(f, data);
    nav.chiudi();
    nav.avviso(`Rata di «${f.nome}» registrata`);
  }

  return (
    <FoglioBase titolo={`Registra «${f.nome}»`} chiudi={nav.chiudi}>
      {p === null ? <p>Non ci sono altre rate da registrare.</p> : (
        <>
          <p>Rata in scadenza il <b>{formatData(p)}</b>: viene aggiunta una spesa di <b>{formatEuro(f.importo)}</b>.</p>
          {rimborsoAuto && <p>Viene aggiunta anche l'entrata del rimborso di <b>{formatEuro(f.rimborso)}</b>.</p>}
          <label>Data del movimento<input type="date" value={data} onInput={(e) => e.currentTarget.value && setData(e.currentTarget.value)} /></label>
          <div class="azioni"><button class="primario" data-fuoco onClick={conferma}>Registra</button></div>
        </>
      )}
    </FoglioBase>
  );
}
