import { expect, it, vi } from 'vitest';
import { nativeEnvironment, storeFocus, withoutFocus } from './store-focus';

const identity = { identityName: 'Example.Journal', publisher: 'CN=Test' };
const fields = { featureId: 'test-feature', token: 'test-value', attestation: 'test-statement' };
const local = () => JSON.stringify({ ...identity, ...fields });

it('liefert ohne Freigabe den manuellen Weg und übernimmt nur eine passende lokale Freigabe', () => {
  expect(storeFocus({}, identity, () => null)).toBeNull();
  expect(storeFocus({}, identity, local)).toEqual(fields);
  for (const other of [{ identityName: 'Other' }, { publisher: 'CN=Other' }])
    expect(() => storeFocus({}, { ...identity, ...other }, local)).toThrow(/andere.*Identität/);
});

it('vermengt CI und lokale Angaben nie und gibt sie nur dem nativen Build weiter', () => {
  const read = vi.fn(local);
  const env = nativeEnvironment({ PATH: 'example' }, fields);
  expect(storeFocus(env, identity, read)).toEqual(fields);
  expect(withoutFocus(env)).toEqual({ PATH: 'example' });
  expect(nativeEnvironment(env, null)).toEqual({ PATH: 'example' });
  expect(() => storeFocus({ ...env, LERNJOURNAL_LAF_TOKEN: '' }, identity, read)).toThrow(/unvollständig/);
  expect(read).not.toHaveBeenCalled();
});

it('verwirft fehlerhafte lokale Daten ohne Inhalte in der Fehlermeldung', () => {
  expect(() => storeFocus({}, identity, () => local().slice(1))).toThrow(
    /^Lokale Fokus-Freigabe ist unlesbar\.$/,
  );
  expect(() => storeFocus({}, identity, () => JSON.stringify({ ...identity, token: fields.token }))).toThrow(
    /^Lokale Fokus-Freigabe ist unvollständig\.$/,
  );
});
