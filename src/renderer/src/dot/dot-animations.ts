// Animationen von Dot als Abfolgen von Posen («Schlüsselbilder»).
//
// Prinzip: Eine Animation ist eine Liste von Schritten. Jeder Schritt sagt
// «geh in dieser Zeit zu dieser Pose». Die eigentliche Bewegung dazwischen
// rechnet der Browser (CSS-Übergang auf transform/opacity). Darum braucht es
// keine Einzelbilder und keine Animationsbibliothek, und jede Animation kann
// bei jedem Ausdruck beginnen.
//
// Ablauf und Zwischenstände folgen den Animationsreihen in
// assets/dot/dot-entwurf.svg (blink, freude, staunen, schlaf, rosette, tonwert,
// passer). Wann welche Animation läuft, steht in dot-triggers.ts.
//
// Keine Imports ausser dot-rig: Die Vorschau (scripts/render-dot.mjs) lädt
// diese Datei ebenfalls.
import { DOT_POSES, ink, patchPose, type DotExpression, type DotPose } from './dot-rig';

export const DOT_ANIMATIONS = [
  'blinzeln', // Augen kurz zu und auf (im Leerlauf automatisch)
  'doppelblinzeln', // zwei schnelle Blinzler hintereinander (lebendig)
  'umschauen-links', // Blick schweift kurz nach links
  'umschauen-rechts', // Blick schweift kurz nach rechts
  'zwinkern-kurz', // freundliches kurzes Zwinkern im Leerlauf
  'gaehnen', // leicht schläfriges Gähnen, dann blinzelnd zurück
  'kichern', // kitzliges Wackeln mit lachenden Augen und Funken
  'erscheinen', // aus dem Nichts hineinwachsen, leichtes Überschwingen
  'verschwinden', // kurz anschwellen, dann wegschrumpfen
  'freude', // neutral → freudig mit Zwischenschritten, Farben treten hervor
  'staunen', // stauchen, strecken, überrascht (squash & stretch)
  'einschlafen', // schläfrig → Augen zu → schlafend mit «z z z»
  'aufwachen', // schlafend → blinzelnd wach
  'rosette', // Meilenstein: Farben kreisen als Rosette um Dot, dann stolz
  'tonwert-ab', // wird kleiner (heller Tonwert)
  'tonwert-auf', // wächst zurück und freut sich
  'passer', // Farbkreise ruckeln wie ein Passerfehler (verwirrt)
  'atmen', // ruhiges Atmen in der Pause (Schleife)
] as const;
export type DotAnimation = (typeof DOT_ANIMATIONS)[number];

export type DotStep = {
  pose: DotPose;
  ms: number; // Dauer des Übergangs zu dieser Pose (0 = sofort)
  ease?: string; // CSS-Easing
  hold?: number; // nach dem Übergang so lange stehen bleiben (ms)
};

export type DotSequence = {
  steps: DotStep[];
  /** Ausdruck am Schluss (darauf kehrt z. B. das Blinzeln zurück) */
  end: DotExpression;
  /** Nach den Schritten weiterlaufende CSS-Schleife */
  loop?: 'atmen';
  /** Dot ist danach unsichtbar (verschwinden) */
  hidden?: boolean;
};

// Bewegungskurven
export const DOT_EASE = {
  out: 'cubic-bezier(0.2, 0.8, 0.2, 1)', // schnell los, weich ankommen
  in: 'cubic-bezier(0.5, 0, 0.75, 0)', // weich los, schnell weg
  inOut: 'cubic-bezier(0.45, 0, 0.25, 1)',
  back: 'cubic-bezier(0.34, 1.56, 0.64, 1)', // mit Überschwingen (lebendig)
} as const;

// Standardzeit für einen gewöhnlichen Ausdruckswechsel
export const DOT_CHANGE_MS = 250;

const pose = (e: DotExpression) => DOT_POSES[e];

// Beide Augen zu, als Strich (Mitte des Blinzelns, Entwurf «blink-3»).
function eyesShut(from: DotPose, arc = 0, ay = -4): DotPose {
  return patchPose(from, {
    eyes: [
      from.eyes[0].closed >= 1 ? {} : { lid: 1, closed: 1, arc, ay },
      from.eyes[1].closed >= 1 ? {} : { lid: 1, closed: 1, arc, ay },
    ],
  });
}

// Alle drei Farbkreise auf einmal setzen (Abstand, Richtungen, Grösse).
function inks(d: number, angles: [number, number, number], s = 1) {
  return { c: ink(d, angles[0], s), m: ink(d, angles[1], s), y: ink(d, angles[2], s) };
}

/**
 * Baut die Schritte einer Animation.
 * @param name   Animation
 * @param target Ausdruck, in dem die Animation endet (bei manchen fest)
 * @param from   aktuelle Pose (Startpunkt)
 */
export function dotSequence(name: DotAnimation, target: DotExpression, from: DotPose): DotSequence {
  const to = pose(target);
  switch (name) {
    case 'blinzeln':
      // 70 ms zu, 90 ms auf: schneller als bewusst wahrnehmbar, wirkt lebendig.
      return {
        end: target,
        steps: [
          { pose: eyesShut(from), ms: 70, ease: DOT_EASE.in },
          { pose: from, ms: 90, ease: DOT_EASE.out },
        ],
      };

    case 'doppelblinzeln':
      return {
        end: target,
        steps: [
          { pose: eyesShut(from), ms: 65, ease: DOT_EASE.in },
          { pose: from, ms: 75, ease: DOT_EASE.out, hold: 85 },
          { pose: eyesShut(from), ms: 65, ease: DOT_EASE.in },
          { pose: from, ms: 90, ease: DOT_EASE.out },
        ],
      };

    case 'umschauen-links':
      return {
        end: target,
        steps: [
          {
            pose: patchPose(from, {
              eyes: [
                { x: from.eyes[0].x - 2.5, y: from.eyes[0].y - 1.5, px: -3.5, py: -1.5 },
                { x: from.eyes[1].x - 2.5, y: from.eyes[1].y - 1.5, px: -3.5, py: -1.5 },
              ],
              brows: [{ y: -33, rot: 8, o: 0.9 }, {}],
            }),
            ms: 260,
            ease: DOT_EASE.out,
            hold: 650,
          },
          { pose: from, ms: 260, ease: DOT_EASE.inOut },
        ],
      };

    case 'umschauen-rechts':
      return {
        end: target,
        steps: [
          {
            pose: patchPose(from, {
              eyes: [
                { x: from.eyes[0].x + 2.5, y: from.eyes[0].y - 1.5, px: 3.5, py: -1.5 },
                { x: from.eyes[1].x + 2.5, y: from.eyes[1].y - 1.5, px: 3.5, py: -1.5 },
              ],
              brows: [{}, { y: -33, rot: -8, o: 0.9 }],
            }),
            ms: 260,
            ease: DOT_EASE.out,
            hold: 650,
          },
          { pose: from, ms: 260, ease: DOT_EASE.inOut },
        ],
      };

    case 'zwinkern-kurz':
      return {
        end: target,
        steps: [
          {
            pose: patchPose(from, {
              eyes: [{ low: Math.max(from.eyes[0].low, 0.12) }, { lid: 1, closed: 1, arc: 1, ay: -2 }],
              mouth: from.mouth.kind === 'none' ? { kind: 'smile' } : {},
            }),
            ms: 150,
            ease: DOT_EASE.out,
            hold: 460,
          },
          { pose: from, ms: 200, ease: DOT_EASE.inOut },
        ],
      };

    case 'gaehnen':
      return {
        end: target,
        steps: [
          {
            pose: patchPose(from, {
              body: { sx: 58 / 60, sy: 62 / 60 },
              bothEyes: { lid: 0.48, tilt: -4, py: 2, ps: 0.78 },
              mouth: { kind: 'o', s: 1.15 },
            }),
            ms: 360,
            ease: DOT_EASE.inOut,
            hold: 480,
          },
          { pose: eyesShut(from), ms: 110, ease: DOT_EASE.in },
          { pose: from, ms: 260, ease: DOT_EASE.out },
        ],
      };

    case 'kichern': {
      // Kitzliges Wackeln (squash & stretch), lachende Bögen, kleine Funken
      const end = target === 'neutral' ? 'begeistert' : target;
      const laugh = patchPose(pose('freudig'), {
        bothEyes: { lid: 1, closed: 1, arc: 1, ay: -3 },
        mouth: { kind: 'bigGrin' },
        extras: { sparkles: 1 },
      });
      return {
        end,
        steps: [
          {
            pose: patchPose(laugh, { body: { sx: 65 / 60, sy: 54 / 60 }, ink: inks(8, [-50, 70, 190]) }),
            ms: 110,
            ease: DOT_EASE.out,
          },
          {
            pose: patchPose(laugh, { body: { sx: 56 / 60, sy: 64 / 60 }, ink: inks(9, [-70, 50, 170]) }),
            ms: 110,
            ease: DOT_EASE.inOut,
          },
          {
            pose: patchPose(laugh, { body: { sx: 64 / 60, sy: 56 / 60 }, ink: inks(8, [-55, 65, 185]) }),
            ms: 110,
            ease: DOT_EASE.inOut,
          },
          {
            pose: patchPose(laugh, { body: { sx: 58 / 60, sy: 62 / 60 }, ink: inks(6, [-60, 60, 180]) }),
            ms: 120,
            ease: DOT_EASE.inOut,
            hold: 160,
          },
          { pose: pose(end), ms: 240, ease: DOT_EASE.back },
        ],
      };
    }

    case 'erscheinen':
      // Aus Grösse 0 mit Überschwingen in den Zielausdruck.
      return {
        end: target,
        steps: [
          { pose: patchPose(to, { figure: { s: 0 } }), ms: 0 },
          { pose: to, ms: 420, ease: DOT_EASE.back },
        ],
      };

    case 'verschwinden':
      return {
        end: target,
        hidden: true,
        steps: [
          { pose: patchPose(from, { figure: { s: from.figure.s * 1.08 } }), ms: 90, ease: DOT_EASE.out },
          { pose: patchPose(from, { figure: { s: 0 } }), ms: 220, ease: DOT_EASE.in },
        ],
      };

    case 'freude': {
      // Entwurf «freude-1…4»: Mund kommt, Wangen heben sich, Farben treten hervor,
      // kurz breit gedrückt, dann rund und freudig.
      const end = target === 'neutral' ? 'freudig' : target;
      return {
        end,
        steps: [
          {
            pose: patchPose(pose('neutral'), {
              ink: inks(2, [-60, 60, 180]),
              bothEyes: { low: 0.15 },
              mouth: { kind: 'smile' },
            }),
            ms: 120,
            ease: DOT_EASE.out,
          },
          {
            pose: patchPose(pose('freudig'), {
              body: { sx: 64 / 60, sy: 56 / 60 },
              ink: inks(4, [-60, 60, 180]),
            }),
            ms: 130,
            ease: DOT_EASE.out,
          },
          { pose: pose(end), ms: 220, ease: DOT_EASE.back },
        ],
      };
    }

    case 'staunen': {
      // Entwurf «staunen-1…4»: stauchen (Augen zukneifen), strecken mit
      // herausspringenden Farben, dann überrascht.
      const end = target === 'neutral' ? 'ueberrascht' : target;
      return {
        end,
        steps: [
          {
            pose: patchPose(eyesShut(from, 1, -2), {
              body: { sx: 68 / 60, sy: 50 / 60 },
              mouth: { kind: 'none' },
            }),
            ms: 120,
            ease: DOT_EASE.in,
          },
          {
            pose: patchPose(pose('ueberrascht'), {
              body: { sx: 52 / 60, sy: 70 / 60 },
              ink: inks(16, [0, 120, -120]),
            }),
            ms: 140,
            ease: DOT_EASE.out,
          },
          { pose: pose(end), ms: 200, ease: DOT_EASE.back },
        ],
      };
    }

    case 'einschlafen':
      // Entwurf «schlaf-1…4»: Lider werden schwer, Augen zu und kleiner, «z z z».
      return {
        end: 'schlafend',
        steps: [
          { pose: pose('schlaefrig'), ms: 500, ease: DOT_EASE.inOut, hold: 300 },
          {
            pose: patchPose(pose('schlafend'), { figure: { s: 56 / 60 }, extras: { zzz: 0 } }),
            ms: 500,
            ease: DOT_EASE.inOut,
          },
          { pose: pose('schlafend'), ms: 600, ease: DOT_EASE.inOut },
        ],
      };

    case 'aufwachen':
      return {
        end: target,
        steps: [
          { pose: pose('schlaefrig'), ms: 250, ease: DOT_EASE.out, hold: 150 },
          { pose: eyesShut(pose('schlaefrig')), ms: 80, ease: DOT_EASE.in },
          { pose: to, ms: 260, ease: DOT_EASE.back },
        ],
      };

    case 'rosette': {
      // Entwurf «rosette-1…6»: Farben treten heraus, ordnen sich als Rosette um
      // den verkleinerten Dot, drehen sich, kehren zurück; am Ende stolz mit Funken.
      const end = target === 'neutral' ? 'stolz' : target;
      const radius = 34;
      const small = radius / 60;
      // Drei sich berührende Farbkreise um Schwarz (Entwurf «rosette-3»).
      // Die Mittelpunkte bilden ein gleichseitiges Dreieck der Seitenlänge 2r.
      const orbit = (2 * radius) / Math.sqrt(3);
      const smile = patchPose(pose('freudig'), { ink: inks(6, [-60, 60, -180]) });
      return {
        end,
        steps: [
          { pose: smile, ms: 200, ease: DOT_EASE.out },
          {
            pose: patchPose(pose('freudig'), {
              body: { sx: 50 / 60, sy: 50 / 60 },
              ink: inks(20, [0, 120, -120], 50 / 60),
            }),
            ms: 220,
            ease: DOT_EASE.out,
          },
          {
            pose: patchPose(pose('freudig'), {
              body: { sx: small, sy: small },
              ink: inks(orbit, [0, 120, -120], small),
            }),
            ms: 280,
            ease: DOT_EASE.out,
            hold: 200,
          },
          {
            pose: patchPose(pose('freudig'), {
              body: { sx: small, sy: small },
              ink: inks(orbit, [30, 150, -90], small),
            }),
            ms: 480,
            hold: 140,
            ease: DOT_EASE.inOut,
          },
          {
            pose: patchPose(pose('freudig'), { ink: inks(6, [30, 150, -90]) }),
            ms: 260,
            ease: DOT_EASE.back,
          },
          { pose: patchPose(pose(end), { extras: { sparkles: 1 } }), ms: 260, ease: DOT_EASE.out, hold: 700 },
          { pose: pose(end), ms: 400, ease: DOT_EASE.inOut },
        ],
      };
    }

    case 'tonwert-ab': {
      const end = target === 'neutral' ? 'klein' : target;
      return {
        end,
        steps: [
          { pose: patchPose(pose('mitfuehlend'), { figure: { s: 42 / 60 } }), ms: 350, ease: DOT_EASE.inOut },
          { pose: pose(end), ms: 400, ease: DOT_EASE.inOut },
        ],
      };
    }

    case 'tonwert-auf': {
      const end = target === 'neutral' ? 'freudig' : target;
      return {
        end,
        steps: [
          { pose: patchPose(pose('neutral'), { figure: { s: 36 / 60 } }), ms: 250, ease: DOT_EASE.out },
          { pose: patchPose(pose('freudig'), { figure: { s: 64 / 60 } }), ms: 320, ease: DOT_EASE.back },
          { pose: pose(end), ms: 220, ease: DOT_EASE.out },
        ],
      };
    }

    case 'passer': {
      // Entwurf «passer-1…4»: gleiches Gesicht, Farbkreise springen hin und her.
      const v = pose('verwirrt');
      const frame = (c: [number, number], m: [number, number], y: [number, number]) =>
        patchPose(v, { ink: { c: ink(...c), m: ink(...m), y: ink(...y) } });
      return {
        end: 'verwirrt',
        steps: [
          { pose: v, ms: 180, ease: DOT_EASE.out },
          { pose: frame([3, 150], [8, -30], [5, 60]), ms: 90, ease: DOT_EASE.inOut },
          { pose: frame([9, -90], [6, 90], [3, 180]), ms: 90, ease: DOT_EASE.inOut },
          { pose: frame([2, 0], [2, 120], [2, -120]), ms: 110, ease: DOT_EASE.inOut, hold: 250 },
          { pose: v, ms: 220, ease: DOT_EASE.out },
        ],
      };
    }

    case 'atmen':
      // Ruhig werden; das eigentliche Atmen ist eine CSS-Schleife (dot.css).
      return {
        end: target === 'neutral' ? 'ruhig' : target,
        loop: 'atmen',
        steps: [{ pose: pose(target === 'neutral' ? 'ruhig' : target), ms: 500, ease: DOT_EASE.inOut }],
      };
  }
}

// Gesamtdauer einer Abfolge (für Tests und Planung)
export function sequenceDuration(seq: DotSequence): number {
  return seq.steps.reduce((sum, s) => sum + s.ms + (s.hold ?? 0), 0);
}
