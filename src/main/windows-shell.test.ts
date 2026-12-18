import { EventEmitter } from 'node:events';
import type { BrowserWindow } from 'electron';
import { expect, it, vi } from 'vitest';
import { WindowsShell } from './windows-shell';

vi.mock('electron', () => ({}));

it('weckt den Hauptprozess nur für laufende Schreibzeit oder Erholung', () => {
  vi.useFakeTimers();
  try {
    const desktop = new WindowsShell('entwicklung', true, () => null);
    const win = Object.assign(new EventEmitter(), {
      isDestroyed: () => false,
      webContents: { on: vi.fn(), send: vi.fn() },
    });
    desktop.attach(win as unknown as BrowserWindow);
    expect(vi.getTimerCount()).toBe(0);
    desktop.command({ action: 'start', minutes: 1, focus: false });
    expect(vi.getTimerCount()).toBe(1);
    desktop.command({ action: 'pause' });
    expect(vi.getTimerCount()).toBe(0);
    desktop.command({ action: 'resume' });
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(60000);
    expect(vi.getTimerCount()).toBe(0);
    desktop.command({ action: 'break' });
    expect(vi.getTimerCount()).toBe(1);
    win.emit('closed');
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
