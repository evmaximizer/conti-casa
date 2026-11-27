// Disegna le icone dell'app (casetta con moneta) e le salva in PNG, senza librerie: solo zlib.
// Uso: npm run icone
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const VERDE = [20, 105, 90];
const BIANCO = [255, 255, 255];
const ORO = [242, 178, 51];
const ORO_SCURO = [214, 146, 28];

function dentroTriangolo(px, py, [ax, ay], [bx, by], [cx, cy]) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

function dentroArrotondato(x, y, r) {
  const cx = Math.min(Math.max(x, r), 1 - r);
  const cy = Math.min(Math.max(y, r), 1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/** Colore (RGBA) del punto (x, y) in coordinate 0–1. */
function colore(x, y, pienoSfondo) {
  if (!pienoSfondo && !dentroArrotondato(x, y, 0.22)) return [0, 0, 0, 0];
  const s = pienoSfondo ? 0.86 : 1; // nell'icona «maskable» il disegno sta nella zona sicura
  const u = (x - 0.5) / s + 0.5;
  const v = (y - 0.5) / s + 0.5;
  const moneta = (u - 0.5) ** 2 + (v - 0.63) ** 2;
  if (moneta <= 0.115 ** 2) {
    if (moneta >= 0.085 ** 2) return [...ORO_SCURO, 255];
    if (Math.abs(u - 0.5) < 0.018 && Math.abs(v - 0.63) < 0.06) return [...ORO_SCURO, 255];
    return [...ORO, 255];
  }
  const tetto = dentroTriangolo(u, v, [0.5, 0.17], [0.13, 0.5], [0.87, 0.5]);
  const corpo = u >= 0.25 && u <= 0.75 && v >= 0.45 && v <= 0.82;
  const camino = u >= 0.64 && u <= 0.72 && v >= 0.22 && v <= 0.4;
  if (tetto || corpo || camino) return [...BIANCO, 255];
  return [...VERDE, 255];
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function blocco(tipo, dati) {
  const lun = Buffer.alloc(4);
  lun.writeUInt32BE(dati.length);
  const td = Buffer.concat([Buffer.from(tipo), dati]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([lun, td, crc]);
}

function png(lato, pienoSfondo) {
  const SS = 4; // sovracampionamento per bordi morbidi
  const righe = Buffer.alloc(lato * (lato * 4 + 1));
  for (let y = 0; y < lato; y++) {
    righe[y * (lato * 4 + 1)] = 0;
    for (let x = 0; x < lato; x++) {
      const somma = [0, 0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = colore((x + (sx + 0.5) / SS) / lato, (y + (sy + 0.5) / SS) / lato, pienoSfondo);
          const a = c[3] / 255;
          somma[0] += c[0] * a; somma[1] += c[1] * a; somma[2] += c[2] * a; somma[3] += c[3];
        }
      }
      const n = SS * SS;
      const alfa = somma[3] / n;
      const o = y * (lato * 4 + 1) + 1 + x * 4;
      const k = alfa > 0 ? 255 / alfa : 0;
      righe[o] = Math.round((somma[0] / n) * k);
      righe[o + 1] = Math.round((somma[1] / n) * k);
      righe[o + 2] = Math.round((somma[2] / n) * k);
      righe[o + 3] = Math.round(alfa);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lato, 0);
  ihdr.writeUInt32BE(lato, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    blocco('IHDR', ihdr),
    blocco('IDAT', deflateSync(righe, { level: 9 })),
    blocco('IEND', Buffer.alloc(0)),
  ]);
}

const dir = new URL('../public/', import.meta.url);
writeFileSync(new URL('icona-192.png', dir), png(192, false));
writeFileSync(new URL('icona-512.png', dir), png(512, false));
writeFileSync(new URL('icona-maskable-512.png', dir), png(512, true));
console.log('Icone create in public/');
