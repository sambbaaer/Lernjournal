import { lazy, Suspense, type ComponentProps } from 'react';

const Drawing = lazy(async () => ({ default: (await import('../drawing/DrawingEditor')).DrawingEditor }));
const Photos = lazy(async () => ({ default: (await import('./PhotoInboxDialog')).PhotoInboxDialog }));

function Loading() {
  return (
    <span
      role="status"
      className="fixed inset-x-0 top-12 z-50 mx-auto w-fit rounded-lg bg-surface p-3 text-sm text-ink shadow-lg"
    >
      Dialog wird geladen …
    </span>
  );
}

export function DrawingEditor(props: ComponentProps<typeof Drawing>) {
  return (
    <Suspense fallback={<Loading />}>
      <Drawing {...props} />
    </Suspense>
  );
}

export function PhotoInboxDialog(props: ComponentProps<typeof Photos>) {
  return (
    <Suspense fallback={<Loading />}>
      <Photos {...props} />
    </Suspense>
  );
}
