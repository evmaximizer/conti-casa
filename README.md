# Conti di casa

App personale per segnare spese ed entrate di famiglia. È una PWA: si installa su Android da Chrome e funziona anche senza rete.

- **I dati restano sul telefono**, in IndexedDB. Niente server, niente account, niente pubblicità, nessuna chiamata esterna (lo impone anche la Content-Security-Policy in `index.html`).
- **Nel repo non ci sono dati personali.** Lo storico si carica dall'app scegliendo il file; i test usano dati inventati. Il `.gitignore` esclude `rows.json`, le copie `*.json` esportate e i `*.csv`.

## Comandi

```
npm install        # una volta
npm run dev        # sviluppo su http://localhost:5173 (senza service worker)
npm test           # test della logica (node --test, dati finti)
npm run build      # controllo dei tipi + build in dist/
npm run preview    # prova della PWA vera su http://localhost:4173 (installabile, offline)
npm run icone      # rigenera le icone PNG in public/
```

Serve Node 22.18 o più recente (i test girano direttamente sui file `.ts`).

## Primo avvio

1. Apri l'app → **Altro** → **Importa lo storico** → scegli `rows.json`. Conti e categorie si creano da soli. Un secondo import chiede se sostituire lo storico precedente, così non si raddoppia; i conti e le categorie rimasti vuoti spariscono.
2. Nella scheda **Categorie** segna come «risparmio» le categorie degli accantonamenti: nel riepilogo si contano a parte, non come spese.
3. Nella scheda **Conti/Cat.** → **Conti** tocca ogni conto e scrivi il **saldo attuale** che vedi in banca: lo storico ha solo i movimenti, non i saldi di partenza.
4. Fai subito una **copia di sicurezza** (Altro → Esporta copia) e tienila fuori dal telefono.

## Funzioni

- **Movimenti**: spesa, entrata o trasferimento; in alto si filtra fra Tutti, Spese ed Entrate. Tocca **+**, scrivi l'importo, scegli la categoria (il conto è già quello usato l'ultima volta), **Salva**.
- **Possibile doppione**: mentre inserisci, se c'è già un movimento con stesso giorno, conto, categoria e importo compare un avviso e il bottone diventa «Salva comunque».
- **Spese fisse e rate**: importo, cadenza, prima scadenza e data di fine facoltativa. Opzione «una quota mi viene rimborsata» (c'è il tasto «Metà») per vedere il costo netto; se scegli una categoria di entrata, registrando la rata si aggiunge anche l'entrata del rimborso. Le rate non si registrano da sole: dall'avviso o dalla scheda si tocca **Registra** (o **Salta** se l'hai già inserita a mano), così non si conta mai due volte.
- **Avvisi** (in cima a Movimenti, all'apertura dell'app): rata in scadenza entro N giorni (impostabile), rata scaduta non registrata, ultima rata in arrivo, spesa fissa finita, copia di sicurezza più vecchia di una settimana. Senza server non ci sono notifiche push.
- **Obiettivi / salvadanaio**: importo da raggiungere, versamenti, percentuale e mese previsto di arrivo alla media mensile dei versamenti.
- **Riepilogo** del mese e dell'anno: entrate, spese, messo da parte (categorie «risparmio») e rimasto = entrate − spese − messo da parte. I trasferimenti restano fuori.
- **Conti e categorie** (scheda «Conti/Cat.»): conti con i saldi (gli archiviati restano nascosti sotto «Archiviati»); categorie: aggiungi, rinomina, cambia colore, segna come risparmio. Eliminando una categoria i suoi movimenti restano, «Senza categoria» (i totali non cambiano); se vuoi, prima li sposti in un'altra.
- **Conti**: si scrive il saldo attuale; l'app ricava il punto di partenza dai movimenti registrati.
- **Copia di sicurezza**: export e ripristino in JSON, export dei movimenti in CSV (separatore «;», virgola decimale: si apre bene con Excel in italiano).

## Struttura

- `src/logic/` — logica pura e testata: importi in centesimi interi, date `aaaa-mm-gg` locali, import dello storico (gli importi in valuta estera che la vecchia app stampa in coda al nome del conto vanno nella nota), totali, doppioni, rate, obiettivi, copie.
- `src/db.ts` — IndexedDB. `src/store.ts` — stato in memoria e salvataggi.
- `src/ui/` — schermate (Preact). `src/sw.js` — service worker, completato alla build da `vite.config.ts`.
- `tests/` — test con dati finti.

## Pubblicazione e installazione sul telefono

L'app è pubblicata su GitHub Pages: **https://evmaximizer.github.io/conti-casa/**. A ogni push su `main` il workflow `.github/workflows/pages.yml` esegue test e build (con base `/conti-casa/`) e aggiorna il sito; l'app installata si aggiorna da sola alla riapertura (compare «È pronta una nuova versione»).

Sul telefono Android: apri l'indirizzo con Chrome → menu ⋮ → **Installa app** (o «Aggiungi a schermata Home»). I dati sono legati a questo indirizzo: se un giorno si cambia hosting, si spostano con la copia di sicurezza JSON.
