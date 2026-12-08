// Zeichnung als React-SVG – aus derselben Elementliste wie der Export
// (shapeElements in @shared/drawing), damit Bildschirm, PDF und Word gleich aussehen.
import { createElement, type ReactNode, type SVGProps } from 'react';
import { shapeElements, type DrawingScene, type Shape, type SvgEl } from '@shared/drawing';

const camel = (key: string) => key.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

function toReact(el: SvgEl, key: string): ReactNode {
  const props: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(el.attrs)) props[camel(k)] = v;
  if (el.tag === 'text') {
    const size = Number(el.attrs['font-size']) || 16;
    return createElement(
      'text',
      { key, ...props },
      (el.lines ?? []).map((line, i) =>
        createElement('tspan', { key: i, x: el.attrs['x'], dy: i === 0 ? 0 : size * 1.2 }, line || ' '),
      ),
    );
  }
  return createElement(el.tag, { key, ...props });
}

export function ShapeSvg({ shape, ...rest }: { shape: Shape } & SVGProps<SVGGElement>) {
  return <g {...rest}>{shapeElements(shape).map((el, i) => toReact(el, String(i)))}</g>;
}

export function DrawingSvg({
  scene,
  title,
  className,
}: {
  scene: DrawingScene;
  title?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${scene.w} ${scene.h}`}
      className={className}
      role="img"
      aria-label={title || 'Zeichnung'}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x={0} y={0} width={scene.w} height={scene.h} fill="#ffffff" />
      {scene.shapes.map((shape, i) => (
        <ShapeSvg key={i} shape={shape} />
      ))}
    </svg>
  );
}
