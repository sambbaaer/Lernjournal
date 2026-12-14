// React-Komponente für Dot: zeichnet das Rig (dot-rig.ts) einmal als SVG und
// lässt den Player (dot-player.ts) Ausdrücke und Animationen darauf abspielen.
//
// Verwendung:
//   <Dot expression="freudig" />                         weicher Wechsel
//   <Dot expression="stolz" sequence={[{ animation: 'rosette', target: 'stolz' }]}
//        sequenceKey={n} />                               Animation(en) abspielen
//
// Dot ist dekorativ (aria-hidden): Die Information steht immer im Text daneben
// (Sprechblase, Infoleiste). Bewegung entfällt bei «Animationen reduzieren».
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DotAnimation } from './dot-animations';
import { observeDotGaze } from './dot-gaze';
import { createDotPlayer, type DotPlayer } from './dot-player';
import { DOT_POSES, DOT_VIEWBOX, dotInnerMarkup, type DotExpression } from './dot-rig';
import './dot.css';

export type DotSequenceItem = { animation: DotAnimation; target: DotExpression };

export type DotProps = {
  /** Ausdruck ohne Animation (weicher Wechsel, 250 ms) */
  expression: DotExpression;
  /** Animationen der Reihe nach; wird bei jeder Änderung von sequenceKey abgespielt */
  sequence?: DotSequenceItem[];
  sequenceKey?: number | string;
  /** Kantenlänge in px (Dot selbst nimmt 60 % davon ein; der Rand ist Platz für Farben und Funken) */
  size?: number;
  /** Im Leerlauf blinzeln (Standard: ja) */
  idleBlink?: boolean;
  /** Im Leerlauf mit Gesichtszügen spielen (Standard: nein) */
  idleMimic?: boolean;
  /** Augen folgen dem Mauszeiger und beim Schreiben der Textstelle (Standard: nein) */
  followCursor?: boolean;
  /** Wird nach dem letzten Schritt der Sequenz aufgerufen (nicht, wenn sie abgelöst wurde) */
  onSequenceEnd?: (key: number | string | undefined) => void;
  className?: string;
};

export function Dot({
  expression,
  sequence,
  sequenceKey,
  size = 72,
  idleBlink = true,
  idleMimic = false,
  followCursor = false,
  onSequenceEnd,
  className,
}: DotProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const playerRef = useRef<DotPlayer | null>(null);
  // Eindeutige IDs für die clipPaths (mehrere Dots auf einer Seite möglich)
  const idPrefix = `dot${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  // Startausdruck nur beim ersten Zeichnen (danach übernimmt der Player)
  const [initial] = useState(expression);
  // Das Markup stammt vollständig aus dot-rig.ts (keine Benutzerdaten) und darf
  // darum als HTML eingesetzt werden. Inline-Styles verhindern ein Aufblitzen
  // der Grundform vor dem ersten Effekt.
  const markup = useMemo(
    () => ({ __html: dotInnerMarkup(DOT_POSES[initial], { idPrefix, inlineStyles: true }) }),
    [initial, idPrefix],
  );

  const endRef = useRef(onSequenceEnd);
  useLayoutEffect(() => {
    endRef.current = onSequenceEnd;
  });

  // Player vor dem ersten Zeichnen anlegen (useLayoutEffect), beim Entfernen aufräumen
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const player = createDotPlayer(svg, { initial, idleBlink, idleMimic });
    playerRef.current = player;
    return () => {
      player.destroy();
      playerRef.current = null;
    };
    // idleBlink/idleMimic werden separat live nachgeführt (kein Player-Neustart)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  useEffect(() => {
    playerRef.current?.setIdleOptions({ idleBlink, idleMimic });
  }, [idleBlink, idleMimic]);

  useEffect(() => {
    const svg = svgRef.current;
    const player = playerRef.current;
    if (!svg || !player) return;
    if (!followCursor) {
      player.setGaze(0, 0);
      return;
    }
    return observeDotGaze(svg, (nx, ny) => player.setGaze(nx, ny));
  }, [followCursor]);

  // Neue Sequenz abspielen, sobald sich sequenceKey ändert. useLayoutEffect:
  // Der erste Schritt (z. B. «erscheinen» ab Grösse 0) muss vor dem ersten
  // Zeichnen stehen, sonst blitzt Dot kurz in voller Grösse auf.
  const playedKey = useRef<number | string | undefined>(undefined);
  const runningKey = useRef<number | string | undefined>(undefined);
  useLayoutEffect(() => {
    const player = playerRef.current;
    if (!player || !sequence?.length || sequenceKey === playedKey.current) return;
    playedKey.current = sequenceKey;
    runningKey.current = sequenceKey;
    let cancelled = false;
    void (async () => {
      for (const item of sequence) {
        if (cancelled) return;
        await player.play(item.animation, item.target);
      }
      if (cancelled) return;
      runningKey.current = undefined;
      endRef.current?.(sequenceKey);
    })();
    return () => {
      cancelled = true;
      runningKey.current = undefined;
    };
    // sequence absichtlich nicht als Abhängigkeit: nur der Schlüssel startet neu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sequenceKey]);

  // Ausdruck ohne Sequenz: weich wechseln (auch falls Player zuvor auf «verschwinden» stand)
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (runningKey.current !== undefined && runningKey.current === sequenceKey) {
      // Die laufende Sequenz endet ohnehin im Zielausdruck.
      if (sequence?.[sequence.length - 1]?.target === expression) return;
    } else if (player.target === expression && !player.hidden) {
      // Steht schon im richtigen Ausdruck oder ist unterwegs dorthin. Verglichen
      // wird das Ziel: Eine abgelöste Animation bliebe sonst in ihrem Ausdruck stehen.
      return;
    }
    player.setExpression(expression);
    // sequenceKey: auch ohne neuen Ausdruck aufräumen, wenn eine Sequenz wegfällt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expression, sequenceKey]);

  return (
    <svg
      ref={svgRef}
      className={`lj-dot${className ? ` ${className}` : ''}`}
      viewBox={DOT_VIEWBOX}
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={markup}
    />
  );
}
