import { useState } from 'preact/hooks';
import { formatData, nomeMese, oggi } from '../logic/date.ts';
import { previsione } from '../logic/obiettivi.ts';
import { formatEuro, importoPerCampo, leggiImporto } from '../logic/soldi.ts';
import { nuovoId, type Obiettivo } from '../logic/tipi.ts';
import { elimina, salva, useDati } from '../store.ts';
import { chiedi, FoglioBase, useNav, Vuoto } from './comuni.tsx';

export function Obiettivi() {
  const d = useDati();
  const nav = useNav();
  return (
    <section>
      <h1 class="titolo">Obiettivi e salvadanai</h1>
      {!d.obiettivi.length && <Vuoto>Nessun obiettivo. Tocca + per crearne uno: per esempio le vacanze o un fondo di emergenza.</Vuoto>}
      <ul class="lista schede-lista">
        {d.obiettivi.map((o) => {
          const p = previsione(o, oggi());
          return (
            <li key={o.id} class="carta">
              <button class="riga" onClick={() => nav.apri({ tipo: 'obiettivo', obiettivo: o })}>
                <span class="riga-testo">
                  <span>{o.nome}</span>
                  <small>{formatEuro(p.versato)} di {formatEuro(o.target)} · {p.percentuale}%</small>
                </span>
              </button>
              <div class="barra grande"><div style={{ width: `${p.percentuale}%` }} /></div>
              <div class="carta-piede">
                <span>{p.raggiunto ? 'Obiettivo raggiunto!'
                  : p.arrivo ? `Arrivo previsto: ${nomeMese(p.arrivo)}, al ritmo attuale di ${formatEuro(p.mediaMensile)} al mese.`
                  : 'Fai un versamento per vedere quando ci arrivi.'}</span>
                <button class="piccolo primario" onClick={() => nav.apri({ tipo: 'versamento', obiettivo: o })}>+ Versa</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FormObiettivo({ iniziale }: { iniziale?: Obiettivo }) {
  const d = useDati();
  const nav = useNav();
  const o = iniziale ? d.obiettivi.find((x) => x.id === iniziale.id) ?? iniziale : undefined;
  const [nome, setNome] = useState(o?.nome ?? '');
  const [target, setTarget] = useState(o ? importoPerCampo(o.target) : '');
  const t = leggiImporto(target);
  const errore = !nome.trim() ? 'Scrivi il nome' : !t ? 'Scrivi l\'importo da raggiungere' : null;

  async function conferma() {
    if (errore || !t) return;
    await salva('obiettivi', { id: o?.id ?? nuovoId(), nome: nome.trim(), target: t, creato: o?.creato ?? oggi(),
      versamenti: o?.versamenti ?? [] });
    nav.chiudi();
  }
  async function cancella() {
    if (!o || !await chiedi(`Eliminare l'obiettivo «${o.nome}» e i suoi versamenti?`, 'Elimina', true)) return;
    await elimina('obiettivi', o.id);
    nav.chiudi();
  }
  async function togliVersamento(id: string) {
    if (!o || !await chiedi('Eliminare questo versamento?', 'Elimina', true)) return;
    await salva('obiettivi', { ...o, versamenti: o.versamenti.filter((v) => v.id !== id) });
  }

  return (
    <FoglioBase titolo={o ? 'Modifica obiettivo' : 'Nuovo obiettivo'} chiudi={nav.chiudi}>
      <label>Nome<input data-fuoco value={nome} maxLength={60} onInput={(e) => setNome(e.currentTarget.value)} /></label>
      <label>Importo da raggiungere (€)<input inputMode="decimal" value={target} placeholder="0,00"
        onInput={(e) => setTarget(e.currentTarget.value)} /></label>
      {o && o.versamenti.length > 0 && (
        <>
          <h4>Versamenti</h4>
          <ul class="lista">
            {[...o.versamenti].sort((a, b) => b.data.localeCompare(a.data)).map((v) => (
              <li key={v.id} class="riga">
                <span class="riga-testo"><span>{formatData(v.data)}</span></span>
                <span>{formatEuro(v.importo)}</span>
                <button class="icona" aria-label="Elimina versamento" onClick={() => togliVersamento(v.id)}>✕</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div class="azioni">
        {o && <button class="secondario pericolo" onClick={cancella}>Elimina</button>}
        <button class="primario" disabled={!!errore} onClick={conferma}>{errore ?? 'Salva'}</button>
      </div>
    </FoglioBase>
  );
}

export function FormVersamento({ obiettivo }: { obiettivo: Obiettivo }) {
  const d = useDati();
  const nav = useNav();
  const o = d.obiettivi.find((x) => x.id === obiettivo.id) ?? obiettivo;
  const [testo, setTesto] = useState('');
  const [data, setData] = useState(oggi());
  const importo = leggiImporto(testo);

  async function conferma() {
    if (!importo) return;
    await salva('obiettivi', { ...o, versamenti: [...o.versamenti, { id: nuovoId(), data, importo }] });
    nav.chiudi();
    nav.avviso('Versamento aggiunto');
  }

  return (
    <FoglioBase titolo={`Versa in «${o.nome}»`} chiudi={nav.chiudi}>
      <label class="campo-importo"><span>€</span>
        <input data-fuoco inputMode="decimal" placeholder="0,00" value={testo} aria-label="Importo"
          onInput={(e) => setTesto(e.currentTarget.value)} /></label>
      <label>Data<input type="date" value={data} onInput={(e) => e.currentTarget.value && setData(e.currentTarget.value)} /></label>
      <p class="nota">Il versamento conta solo per l'obiettivo. Se vuoi che compaia anche nei conti, registra pure il movimento (per esempio un trasferimento o una spesa in una categoria «risparmio»).</p>
      <div class="azioni"><button class="primario" disabled={!importo} onClick={conferma}>{importo ? 'Aggiungi' : 'Scrivi l\'importo'}</button></div>
    </FoglioBase>
  );
}
