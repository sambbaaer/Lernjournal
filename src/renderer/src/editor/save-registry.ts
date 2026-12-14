// Strg+S, «Erneut versuchen», Projektwechsel und Fensterschliessen müssen
// auch Änderungen aus bereits verlassenen Dokumentansichten berücksichtigen.
type Save = () => Promise<boolean>;
let current: Save | null = null;
const detached = new Map<Save, Promise<boolean> | null>();

export function registerSaveNow(fn: Save | null): void {
  current = fn;
}

// Parallel eintreffende Anfragen warten auf denselben Versuch. Bei einem
// Fehler bleibt die Funktion bis zum nächsten erfolgreichen Versuch erreichbar.
export function saveOnUnmount(flush: Save): Promise<boolean> {
  const running = detached.get(flush);
  if (running) return running;
  const attempt = flush()
    .catch(() => false)
    .then((ok) => {
      if (ok) detached.delete(flush);
      else detached.set(flush, null);
      return ok;
    });
  detached.set(flush, attempt);
  return attempt;
}

export function saveNow(): Promise<boolean> | null {
  const saves = [...detached.keys()].map(saveOnUnmount);
  if (current && !detached.has(current)) saves.push(current().catch(() => false));
  return saves.length ? Promise.all(saves).then((results) => results.every(Boolean)) : null;
}

export async function saveIfNeeded(): Promise<boolean> {
  return (await saveNow()) ?? true;
}
