import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

const pacchetto = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

/**
 * Genera sw.js alla build con l'elenco di tutti i file dell'app, così funziona offline
 * fin dalla prima apertura. Nessuna libreria esterna.
 */
function serviceWorker(): Plugin {
  return {
    name: 'conti-casa-sw',
    apply: 'build',
    generateBundle(_opzioni, bundle) {
      const pubblici = readdirSync(new URL('./public', import.meta.url));
      const file = ['./', ...Object.keys(bundle).filter((f) => !f.endsWith('.map')), ...pubblici].sort();
      const impronta = createHash('sha256');
      for (const [nome, b] of Object.entries(bundle)) {
        impronta.update(nome);
        impronta.update(b.type === 'chunk' ? b.code : typeof b.source === 'string' ? b.source : Buffer.from(b.source));
      }
      const versione = `conti-casa-${pacchetto.version}-${impronta.digest('hex').slice(0, 10)}`;
      const sorgente = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8')
        .replace("'__VERSIONE__'", JSON.stringify(versione))
        .replace("['__FILE__']", JSON.stringify(file));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sorgente });
    },
  };
}

export default defineConfig({
  base: './',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  define: { 'import.meta.env.VITE_VERSIONE': JSON.stringify(pacchetto.version) },
  build: { target: 'es2022', sourcemap: false },
  plugins: [serviceWorker()],
});
