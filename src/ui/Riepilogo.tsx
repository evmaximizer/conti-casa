import { useMemo, useState } from 'preact/hooks';
import { MESI_BREVI, nomeMese, spostaMese } from '../logic/date.ts';
import { SENZA, totaliPerMese, totaliPeriodo, type Totali } from '../logic/riepilogo.ts';
import { formatEuro } from '../logic/soldi.ts';
import type { Categoria } from '../logic/tipi.ts';
import { useDati } from '../store.ts';
import { Pallino, Segmenti, Vuoto } from './comuni.tsx';

export function Riepilogo({ mese, cambiaMese }: { mese: string; cambiaMese: (m: string) => void }) {
  const d = useDati();
  const [vista, setVista] = useState<'mese' | 'anno'>('mese');
  const anno = Number(mese.slice(0, 4));
  const prefisso = vista === 'mese' ? mese : String(anno);
  const t = useMemo(() => totaliPeriodo(d.movimenti, d.categorie, prefisso), [d.movimenti, d.categorie, prefisso]);
  const mesi = useMemo(() => (vista === 'anno' ? totaliPerMese(d.movimenti, d.categorie, anno) : []),
    [d.movimenti, d.categorie, anno, vista]);

  return (
    <section>
      <Segmenti valore={vista} cambia={setVista} opzioni={[['mese', 'Mese'], ['anno', 'Anno']]} />
      <div class="mese-nav">
        <button class="icona" aria-label="Indietro"
          onClick={() => cambiaMese(spostaMese(mese, vista === 'mese' ? -1 : -12))}>‹</button>
        <h1>{vista === 'mese' ? nomeMese(mese) : anno}</h1>
        <button class="icona" aria-label="Avanti"
          onClick={() => cambiaMese(spostaMese(mese, vista === 'mese' ? 1 : 12))}>›</button>
      </div>

      <div class="schede" data-periodo={prefisso}>
        <Scheda nome="Entrate" c={t.entrate} classe="piu" chiave="entrate" />
        <Scheda nome="Spese" c={t.spese} classe="meno" chiave="spese" />
        <Scheda nome="Messo da parte" c={t.risparmio} chiave="risparmio" />
        <Scheda nome="Rimasto" c={t.rimasto} classe={t.rimasto < 0 ? 'meno' : 'piu'} chiave="rimasto" />
      </div>
      <p class="nota-centro">
        Rimasto = entrate − spese − messo da parte. I trasferimenti tra conti non contano.
        {d.categorie.some((c) => c.risparmio) ? '' : ' Per contare a parte gli accantonamenti, segna le categorie «risparmio» nella scheda Conti/Cat..'}
      </p>

      {vista === 'anno' && (
        <table class="tabella">
          <thead><tr><th>Mese</th><th>Entrate</th><th>Spese</th><th>Rimasto</th></tr></thead>
          <tbody>
            {mesi.map((m, i) => (
              <tr key={i} class={m.movimenti ? 'cliccabile' : 'spento'} onClick={() => {
                cambiaMese(`${anno}-${String(i + 1).padStart(2, '0')}`);
                setVista('mese');
              }}>
                <td>{MESI_BREVI[i]}</td>
                <td>{formatEuro(m.entrate)}</td>
                <td>{formatEuro(m.spese)}</td>
                <td class={m.rimasto < 0 ? 'meno' : ''}>{formatEuro(m.rimasto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {t.movimenti === 0 ? <Vuoto>Nessun movimento in questo periodo.</Vuoto> : (
        <>
          <PerCategoria titolo="Spese per categoria" t={t} categorie={d.categorie.filter((c) => c.tipo === 'spesa' && !c.risparmio)} senza={SENZA.spesa} />
          <PerCategoria titolo="Messo da parte" t={t} categorie={d.categorie.filter((c) => c.risparmio)} />
          <PerCategoria titolo="Entrate per categoria" t={t} categorie={d.categorie.filter((c) => c.tipo === 'entrata')} senza={SENZA.entrata} />
        </>
      )}
    </section>
  );
}

function Scheda({ nome, c, classe, chiave }: { nome: string; c: number; classe?: string; chiave: string }) {
  return (
    <div class="scheda" data-totale={chiave} data-centesimi={c}>
      <small>{nome}</small>
      <b class={classe}>{formatEuro(c)}</b>
    </div>
  );
}

function PerCategoria({ titolo, t, categorie, senza }: { titolo: string; t: Totali; categorie: Categoria[]; senza?: string }) {
  const voci = senza ? [...categorie, { id: senza, nome: 'Senza categoria', colore: 'var(--tenue)' }] : categorie;
  const righe = voci.map((c) => ({ c, v: t.perCategoria.get(c.id) ?? 0 })).filter((r) => r.v > 0)
    .sort((a, b) => b.v - a.v);
  if (!righe.length) return null;
  const totale = righe.reduce((s, r) => s + r.v, 0);
  const max = righe[0].v;
  return (
    <div class="blocco">
      <h3>{titolo} <small>{formatEuro(totale)}</small></h3>
      <ul class="barre">
        {righe.map(({ c, v }) => (
          <li key={c.id}>
            <div class="barra-testo">
              <span><Pallino colore={c.colore} />{c.nome}</span>
              <span>{formatEuro(v)} <small>{Math.round((v * 100) / totale)}%</small></span>
            </div>
            <div class="barra"><div style={{ width: `${Math.max(2, (v * 100) / max)}%`, background: c.colore }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
