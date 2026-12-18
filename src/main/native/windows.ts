import { createRequire } from 'node:module';
import path from 'node:path';
import { release } from 'node:os';

export interface WindowsApi {
  isPackaged(): boolean;
  scheduleToast(xml: string, at: number): boolean;
  removeScheduledToasts(): boolean;
  focusAvailable(): boolean;
  focusActive(): boolean | null;
  tryStartFocus(end: number): boolean;
  endFocus(): boolean;
}
const unavailable = () => false;
export const fallback: WindowsApi = {
  isPackaged: unavailable,
  scheduleToast: unavailable,
  removeScheduledToasts: unavailable,
  focusAvailable: unavailable,
  focusActive: () => null,
  tryStartFocus: unavailable,
  endFocus: unavailable,
};

// Ausschliesslich aus dem schreibgeschützten MSIX laden. Keine Suche
// im Arbeitsordner, keinerlei Dateipfad oder native Funktion im Renderer.
export function loadWindows(store: boolean): WindowsApi {
  if (!store || process.platform !== 'win32') return fallback;
  try {
    const binding = createRequire(import.meta.url)(
      path.join(process.resourcesPath, 'app.asar.unpacked', 'out', 'native', 'windows.node'),
    ) as WindowsApi;
    if (
      Object.keys(fallback).every((key) => typeof binding[key as keyof WindowsApi] === 'function') &&
      binding.isPackaged()
    )
      return Number(release().split('.')[2]) >= 22000
        ? binding
        : {
            ...fallback,
            isPackaged: () => binding.isPackaged(),
            scheduleToast: (xml, at) => binding.scheduleToast(xml, at),
            removeScheduledToasts: () => binding.removeScheduledToasts(),
          };
  } catch {
    console.warn('Windows-Erweiterung nicht verfügbar.');
  }
  return fallback;
}
