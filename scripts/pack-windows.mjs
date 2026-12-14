// Gemeinsamer Testbuild einschliesslich des Moduls ohne Store-Schlüssel.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const cli = createRequire(import.meta.url).resolve('electron-builder/cli.js');
const result = spawnSync(process.execPath, [cli, '--win', '--publish', 'never'], {
  stdio: 'inherit',
  env: { ...process.env, LERNJOURNAL_INCLUDE_NATIVE: '1' },
});
process.exitCode = result.status ?? 1;
