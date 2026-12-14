import { afterEach, expect, it, vi } from 'vitest';
import { registerSaveNow } from '../editor/save-registry';
import { createJournal, deleteJournal, duplicateJournal, openJournal, openLinkedJournal } from './actions';

afterEach(() => registerSaveNow(null));

it.each([openJournal, openLinkedJournal, duplicateJournal, deleteJournal])(
  'bricht %s vor dem Zugriff auf das Journal ab, wenn das Speichern scheitert',
  async (action) => {
    registerSaveNow(async () => false);
    const dispatch = vi.fn();
    await action(dispatch, 'test');
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'notice',
      text: 'Speichere deine Änderungen zuerst.',
    });
  },
);

it('nimmt Eingaben sofort im Platzhalter an und bricht vor dem Anlegen ab, wenn das Speichern scheitert', async () => {
  registerSaveNow(async () => false);
  const dispatch = vi.fn();
  const creating = createJournal(dispatch);
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'journalCreating' });
  await creating;
  expect(dispatch).toHaveBeenNthCalledWith(2, { type: 'journalCreateFailed' });
  expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'notice' }));
});
