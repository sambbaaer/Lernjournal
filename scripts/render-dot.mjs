// Dot: Vorschauseite und Bilder für Windows-Benachrichtigungen erzeugen.
//
//   node scripts/render-dot.mjs
//
// Erzeugt aus dem Rig (src/renderer/src/dot/) – also aus genau dem Code, den
// auch die App verwendet:
//   assets/dot/vorschau.html        Alle Ausdrücke, alle Animationen und alle
//                                   Ereignisse zum Durchklicken (Doppelklick
//                                   öffnet sie im Browser, ohne Server)
//   assets/dot/vorschau-rig.png     Übersicht aller Ausdrücke
//   assets/dot/toast/*.png          Bilder für Windows-Benachrichtigungen
//                                   (48/96/192 px = 100/200/400 % Skalierung)
//
// Braucht Chromium von Playwright (npx playwright install chromium) oder einen
// Pfad in LJ_CHROMIUM. Node 22.18+ (lädt TypeScript direkt, ohne Build).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { chromium } from 'playwright';
import {
  DOT_EXPRESSIONS,
  DOT_EXPRESSION_LABELS,
  DOT_POSES,
  dotSvg,
  patchPose,
} from '../src/renderer/src/dot/dot-rig.ts';

const repo = path.resolve(import.meta.dirname, '..');
const dotSrc = path.join(repo, 'src', 'renderer', 'src', 'dot');
const outDir = path.join(repo, 'assets', 'dot');

// Bilder für Benachrichtigungen: welcher Ausdruck wofür (siehe ANIMATIONEN.md)
const TOAST_EXPRESSIONS = ['neugierig', 'mitfuehlend', 'ruhig', 'freudig', 'stolz', 'begeistert'];
const TOAST_SIZES = [48, 96, 192];
// Enger Ausschnitt (Funken und «z z z» fallen weg) und heller Rand: Windows
// zeigt Benachrichtigungen im Dunkelmodus dunkelgrau – ohne Rand wäre der
// schwarze Punkt kaum zu sehen.
const TOAST_VIEWBOX = '-76 -76 152 152';
const TOAST_OUTLINE = '#ffffff';

// TypeScript der Dot-Dateien für den Browser aufbereiten: Typen entfernen,
// Imports/Exports streichen und alles in EIN Skript hängen (Reihenfolge =
// Abhängigkeiten). Funktioniert, weil diese Dateien nur einfache Imports haben.
function browserBundle(files) {
  return files
    .map((file) => {
      const ts = readFileSync(path.join(dotSrc, file), 'utf8');
      return stripTypeScriptTypes(ts, { mode: 'strip' })
        .replace(/^import[\s\S]*?from '[^']+';\s*$/gm, '')
        .replace(/^export (?=const|function|async function)/gm, '')
        .replace(/^export type[\s\S]*?;\s*$/gm, '');
    })
    .join('\n');
}

function previewHtml() {
  const css = readFileSync(path.join(dotSrc, 'dot.css'), 'utf8');
  const script = browserBundle(['dot-rig.ts', 'dot-animations.ts', 'dot-player.ts', 'dot-triggers.ts']);
  const grid = DOT_EXPRESSIONS.map(
    (e, i) =>
      `<figure><button type="button" class="pick" data-expr="${e}" title="Auf die grosse Figur übernehmen">${dotSvg(DOT_POSES[e], 120, { idPrefix: `g${i}` })}</button><figcaption>${DOT_EXPRESSION_LABELS[e]}</figcaption></figure>`,
  ).join('\n');

  return `<!doctype html>
<html lang="de-CH">
<head>
<meta charset="utf-8">
<title>Dot – Vorschau der Ausdrücke und Animationen</title>
<!-- Erzeugt von scripts/render-dot.mjs. Nicht von Hand bearbeiten. -->
<style>
:root { color-scheme: light dark; font: 14px/1.4 system-ui, 'Segoe UI', sans-serif; }
body { margin: 0; padding: 24px; background: light-dark(#f3efe9, #1c1b1a); color: light-dark(#2d2623, #f2ece8); }
body.dunkel { color-scheme: dark; } body.hell { color-scheme: light; }
h1 { font-size: 20px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 28px 0 8px; }
p.hint { margin: 0 0 16px; color: light-dark(#65574e, #c5b9b2); max-width: 70ch; }
.stage { display: flex; gap: 32px; align-items: flex-start; flex-wrap: wrap; }
.big { background: light-dark(#fffdf9, #252321); border: 1px solid light-dark(#d8cfc5, #4a423c); border-radius: 12px; padding: 12px; }
.bubble { min-height: 3.2em; max-width: 22rem; margin-top: 8px; padding: 8px 10px; border-radius: 8px; background: light-dark(#fffdf9, #252321); border: 1px solid light-dark(#d8cfc5, #4a423c); }
.bubble:empty { visibility: hidden; }
.buttons { display: flex; flex-wrap: wrap; gap: 6px; max-width: 760px; }
.buttons button, .opts label { font: inherit; padding: 4px 10px; border-radius: 6px; border: 1px solid light-dark(#cfc4b8, #5a514a); background: light-dark(#fff, #2c2927); color: inherit; cursor: pointer; }
.buttons button small { color: light-dark(#65574e, #c5b9b2); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, 136px); gap: 4px; }
figure { margin: 0; text-align: center; } figcaption { font-size: 12px; color: light-dark(#65574e, #c5b9b2); }
.pick { background: none; border: 0; padding: 0; cursor: pointer; }
.opts { display: flex; gap: 8px; margin: 12px 0; flex-wrap: wrap; }
${css}
/* Vorschau: Bewegung reduzieren per Schalter simulieren */
.reduziert .lj-dot [data-part] { transition: none !important; }
.reduziert .lj-dot * { animation: none !important; }
</style>
</head>
<body>
<h1>Dot – Ausdrücke und Animationen</h1>
<p class="hint">Diese Seite verwendet denselben Code wie die App (Rig, Animationen, Player, Regeln). Ereignisse zeigen, was Dot in der App tut – hier ohne die Prüfung, ob er gerade darf.</p>

<div class="opts">
  <label><input type="checkbox" id="reduziert"> Bewegung reduzieren</label>
  <label><input type="radio" name="farbe" value="" checked> Systemfarben</label>
  <label><input type="radio" name="farbe" value="hell"> Hell</label>
  <label><input type="radio" name="farbe" value="dunkel"> Dunkel</label>
</div>

<div class="stage">
  <div class="big">
    <svg id="dot" class="lj-dot" viewBox="-100 -100 200 200" width="260" height="260" aria-hidden="true"></svg>
    <div class="bubble" id="bubble" role="status"></div>
  </div>
  <div>
    <h2 style="margin-top:0">Animationen</h2>
    <div class="buttons" id="animationen"></div>
    <h2>Ereignisse aus der App</h2>
    <div class="buttons" id="ereignisse"></div>
  </div>
</div>

<h2>Ausdrücke (klicken = weich auf die grosse Figur wechseln)</h2>
<div class="grid">${grid}</div>

<script type="module">
${script}

const svg = document.getElementById('dot');
svg.innerHTML = dotInnerMarkup(DOT_POSES.neutral, { idPrefix: 'gross', inlineStyles: true });
const bubble = document.getElementById('bubble');
const reduziert = document.getElementById('reduziert');
const player = createDotPlayer(svg, { initial: 'neutral', reducedMotion: () => reduziert.checked });
reduziert.addEventListener('change', () => document.body.classList.toggle('reduziert', reduziert.checked));
document.querySelectorAll('input[name=farbe]').forEach((r) =>
  r.addEventListener('change', () => { document.body.className = r.value + (reduziert.checked ? ' reduziert' : ''); }),
);

document.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => {
  bubble.textContent = '';
  player.setExpression(b.dataset.expr);
}));

const anim = document.getElementById('animationen');
for (const name of DOT_ANIMATIONS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = name;
  b.addEventListener('click', async () => {
    bubble.textContent = '';
    // Nach «verschwinden» zurückholen, damit man weiter probieren kann
    if (name === 'verschwinden') { await player.play(name); setTimeout(() => player.play('erscheinen', 'neutral'), 600); }
    else await player.play(name, player.expression === 'klein' && name !== 'tonwert-auf' ? 'neutral' : player.expression);
  });
  anim.append(b);
}

// Beispiel-Ereignisse (wie die App sie meldet)
const EVENTS = [
  ['Erster Start', { type: 'erster-start' }],
  ['Startansicht', { type: 'startansicht', daysSinceLastJournal: 3 }],
  ['Startansicht mit Entwurf', { type: 'startansicht', daysSinceLastJournal: 2, draftTitle: 'Farbwerk einstellen' }],
  ['Zurück nach 3 Wochen', { type: 'startansicht', daysSinceLastJournal: 21 }],
  ['Noch kein Journal', { type: 'keine-journale' }],
  ['Suche ohne Treffer', { type: 'keine-treffer' }],
  ['Journal angelegt (1.)', { type: 'journal-angelegt', count: 1 }],
  ['Journal abgeschlossen (1.)', { type: 'journal-abgeschlossen', count: 1, reflectionEmpty: false }],
  ['Abgeschlossen, Reflexion leer', { type: 'journal-abgeschlossen', count: 4, reflectionEmpty: true }],
  ['12 abgeschlossen', { type: 'journal-abgeschlossen', count: 12, reflectionEmpty: false }],
  ['Erinnerung fällig', { type: 'erinnerung-faellig' }],
  ['Schreibzeit Start', { type: 'schreibzeit-start' }],
  ['Schreibzeit Pause', { type: 'schreibzeit-pause' }],
  ['Schreibzeit weiter', { type: 'schreibzeit-weiter' }],
  ['Schreibzeit Ende', { type: 'schreibzeit-ende', minutes: 25 }],
  ['Leerlauf (10 Min.)', { type: 'leerlauf' }],
  ['Wieder aktiv', { type: 'wieder-aktiv' }],
  ['Klick auf Dot', { type: 'dot-angeklickt', tipIndex: 0 }],
  ['Fachbegriff des Tages', { type: 'fachbegriff-des-tages', term: 'Tonwertzunahme' }],
  ['Update', { type: 'update', version: '0.5.0', highlight: 'Schreibzeit mit Pausen.' }],
  ['Export fertig', { type: 'export-fertig' }],
];
let tip = 0;
const ev = document.getElementById('ereignisse');
for (const [label, event] of EVENTS) {
  const b = document.createElement('button');
  b.type = 'button';
  const r0 = reactionFor(event);
  b.innerHTML = label + ' <small>(' + r0.category + ')</small>';
  b.addEventListener('click', async () => {
    const r = reactionFor(event.type === 'dot-angeklickt' ? { ...event, tipIndex: tip++ } : event);
    bubble.textContent = r.message ?? '';
    if (player.hidden && r.animation !== 'erscheinen') await player.play('erscheinen', 'neutral');
    await player.play(r.animation ?? 'erscheinen', r.expression);
    if (r.thenHide) setTimeout(async () => { bubble.textContent = ''; await player.play('verschwinden'); setTimeout(() => player.play('erscheinen', 'neutral'), 800); }, 2500);
  });
  ev.append(b);
}
</script>
</body>
</html>
`;
}

async function main() {
  mkdirSync(path.join(outDir, 'toast'), { recursive: true });
  const html = previewHtml();
  writeFileSync(path.join(outDir, 'vorschau.html'), html);

  const browser = await chromium.launch(
    process.env.LJ_CHROMIUM ? { executablePath: process.env.LJ_CHROMIUM } : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });

    // Übersicht aller Ausdrücke
    await page.setContent(
      `<body style="margin:0;padding:12px;background:#fff;font:13px system-ui;color:#666">
       <div id="g" style="display:grid;grid-template-columns:repeat(7,150px)">${DOT_EXPRESSIONS.map(
         (e, i) =>
           `<figure style="margin:0;text-align:center">${dotSvg(DOT_POSES[e], 150, { idPrefix: `o${i}` })}<figcaption>${DOT_EXPRESSION_LABELS[e]}</figcaption></figure>`,
       ).join('')}</div></body>`,
    );
    await page.locator('#g').screenshot({ path: path.join(outDir, 'vorschau-rig.png') });

    // Bilder für Benachrichtigungen (transparent)
    for (const expr of TOAST_EXPRESSIONS) {
      for (const size of TOAST_SIZES) {
        // Funken liegen ausserhalb des engen Ausschnitts: weglassen
        const pose = patchPose(DOT_POSES[expr], { extras: { sparkles: 0 } });
        const svg = dotSvg(pose, size, {
          idPrefix: `t${size}`,
          outline: TOAST_OUTLINE,
          viewBox: TOAST_VIEWBOX,
        });
        await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
        await page
          .locator('svg')
          .screenshot({ path: path.join(outDir, 'toast', `dot-${expr}-${size}.png`), omitBackground: true });
      }
    }
  } finally {
    await browser.close();
  }
  console.log(
    `Dot: Vorschau und ${TOAST_EXPRESSIONS.length * TOAST_SIZES.length} Bilder in assets/dot/ erzeugt.`,
  );
}

await main();
