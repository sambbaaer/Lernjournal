import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { StoreIdentity } from '../electron-builder';

const keys = ['LERNJOURNAL_LAF_FEATURE_ID', 'LERNJOURNAL_LAF_TOKEN', 'LERNJOURNAL_LAF_ATTESTATION'] as const;
type Focus = { featureId: string; token: string; attestation: string };
type Identity = Pick<StoreIdentity, 'identityName' | 'publisher'>;

export function withoutFocus(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const clean = { ...env };
  for (const key of keys) delete clean[key];
  return clean;
}

// Nur der lokale Store-Build liest den benutzergebundenen DPAPI-Eintrag.
// Die Ausgabe bleibt im Prozess. Fehler enthalten weder Rohdaten noch das JSON.
function readLocal(): string | null {
  const { LOCALAPPDATA, SystemRoot } = process.env;
  if (process.platform !== 'win32' || !LOCALAPPDATA || !SystemRoot) return null;
  const file = path.join(LOCALAPPDATA, 'Lernjournal-Build', 'focus.dpapi');
  if (!existsSync(file)) return null;
  const powershell = path.join(SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const result = spawnSync(
    powershell,
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Security
    $bytes = [Security.Cryptography.ProtectedData]::Unprotect(
      [IO.File]::ReadAllBytes($env:LJ_FOCUS_FILE), $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
    [Console]::OpenStandardOutput().Write($bytes, 0, $bytes.Length)
  `,
    ],
    {
      env: { ...withoutFocus(process.env), LJ_FOCUS_FILE: file },
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    },
  );
  if (result.status !== 0) throw Error('Lokale Fokus-Freigabe konnte nicht entschlüsselt werden.');
  return result.stdout;
}

export function storeFocus(env: NodeJS.ProcessEnv, identity: Identity, read = readLocal): Focus | null {
  const [featureId, token, attestation] = keys.map((key) => env[key]?.trim());
  if (featureId || token || attestation) {
    if (!featureId || !token || !attestation)
      throw Error('LAF-Angaben unvollständig. Feature-ID, Token und Attestierung gemeinsam setzen.');
    return { featureId, token, attestation };
  }
  const data = read();
  if (data === null) return null;
  let saved: Partial<Focus & Identity> | null;
  try {
    saved = JSON.parse(data);
  } catch {
    throw Error('Lokale Fokus-Freigabe ist unlesbar.');
  }
  if (saved?.identityName !== identity.identityName || saved.publisher !== identity.publisher)
    throw Error('Die lokale Fokus-Freigabe gehört zu einer anderen Store-Identität.');
  const valid = (value: unknown): value is string =>
    typeof value === 'string' && !!value.trim() && !value.includes('\0');
  if (!valid(saved.featureId) || !valid(saved.token) || !valid(saved.attestation))
    throw Error('Lokale Fokus-Freigabe ist unvollständig.');
  return { featureId: saved.featureId, token: saved.token, attestation: saved.attestation };
}

export function nativeEnvironment(env: NodeJS.ProcessEnv, focus: Focus | null): NodeJS.ProcessEnv {
  const clean = withoutFocus(env);
  if (focus) {
    clean[keys[0]] = focus.featureId;
    clean[keys[1]] = focus.token;
    clean[keys[2]] = focus.attestation;
  }
  return clean;
}
