import { afterEach, expect, it, vi } from 'vitest';
import { registerSaveNow, saveIfNeeded, saveNow, saveOnUnmount } from './save-registry';

afterEach(() => registerSaveNow(null));

it('behält Fehler beim Verlassen bis zum erfolgreichen Wiederholen', async () => {
  const flush = vi
    .fn(async () => true)
    .mockRejectedValueOnce(new Error('IPC'))
    .mockResolvedValueOnce(false);
  expect(await saveOnUnmount(flush)).toBe(false);
  expect(await saveIfNeeded()).toBe(false);
  expect(await saveNow()).toBe(true);
  expect(saveNow()).toBeNull();
  expect(flush).toHaveBeenCalledTimes(3);
});

it('wartet beim Schliessen auch auf den laufenden Versuch des vorherigen Dokuments', async () => {
  const flush = vi.fn(async () => true).mockResolvedValueOnce(false);
  const active = vi.fn(async () => true);
  registerSaveNow(active);
  const leaving = saveOnUnmount(flush);
  expect(await saveIfNeeded()).toBe(false);
  expect(await leaving).toBe(false);
  expect(flush).toHaveBeenCalledTimes(1);
  expect(active).toHaveBeenCalledTimes(1);
  expect(await saveOnUnmount(flush)).toBe(true);
  expect(await saveIfNeeded()).toBe(true);
  expect(flush).toHaveBeenCalledTimes(2);
});
