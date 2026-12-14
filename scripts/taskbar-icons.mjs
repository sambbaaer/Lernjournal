// Eigene kleine Zeichen für die Taskleiste, in beiden Windows-Auflösungen.
// Vierfache Abtastung glättet die diagonalen Kanten auch bei 16 Pixeln.
import { crc32, deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
function uint(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(id, data) {
  const body = Buffer.concat([Buffer.from(id), data]);
  return Buffer.concat([uint(data.length), body, uint(crc32(body))]);
}
const shapes = {
  pause: (x, y) => Math.abs(y) < 5 && Math.abs(x) >= 1 && Math.abs(x) <= 4,
  resume: (x, y) => x >= -4 && Math.abs(y) < (6 - x) * 0.6,
  stop: (x, y) => Math.abs(x) < 4.5 && Math.abs(y) < 4.5,
  extend: (x, y) => Math.min(Math.abs(x), Math.abs(y)) < 1.3 && Math.max(Math.abs(x), Math.abs(y)) < 5,
  reminder: (x, y) => Math.abs(x) < 1.3 && ((y > -5 && y < 1) || (y > 2 && y < 5)),
  handover: (x, y) =>
    (Math.abs(x) < 1.2 && y > -4 && y < 5) || (Math.abs(Math.abs(x) - y - 4) < 1.6 && y < 1),
};
mkdirSync('assets/taskbar', { recursive: true });
for (const [name, shape] of Object.entries(shapes))
  for (const n of [16, 32]) {
    const pixels = [];
    for (let j = 0; j < n; j++) {
      pixels.push(0);
      for (let i = 0; i < n; i++) {
        let alpha = 0,
          white = 0;
        for (let k = 0; k < 16; k++) {
          const x = ((i + ((k % 4) + 0.5) / 4) * 16) / n - 8,
            y = ((j + (Math.floor(k / 4) + 0.5) / 4) * 16) / n - 8;
          if (Math.hypot(x, y) > 8) continue;
          alpha++;
          if (shape(x, y) || Math.hypot(x, y) > 7) white++;
        }
        const color = name === 'handover' ? [23, 86, 126] : [149, 49, 45];
        pixels.push(
          ...color.map((c) => Math.round(c + ((255 - c) * white) / (alpha || 1))),
          Math.round((alpha * 255) / 16),
        );
      }
    }
    writeFileSync(
      'assets/taskbar/' + name + (n === 32 ? '@2x' : '') + '.png',
      Buffer.concat([
        Buffer.from('89504e470d0a1a0a', 'hex'),
        chunk('IHDR', Buffer.concat([uint(n), uint(n), Buffer.from([8, 6, 0, 0, 0])])),
        chunk('IDAT', deflateSync(Buffer.from(pixels))),
        chunk('IEND', Buffer.alloc(0)),
      ]),
    );
  }
