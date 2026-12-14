// Nur der Store-Build darf die Freigabe von Microsoft übernehmen. Die
// generierte Headerdatei bleibt lokal und wird auch bei Buildfehlern entfernt.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';

if (process.platform !== 'win32')
  throw Error('Das Windows-Modul benötigt Windows, Visual Studio und das Windows SDK.');
const require = createRequire(import.meta.url);
const { devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
const variables = ['FEATURE_ID', 'TOKEN', 'ATTESTATION'].map((key) => 'LERNJOURNAL_LAF_' + key);
const env = { ...process.env };
const values = variables.map((key) => {
  const v = process.argv.includes('--store') ? (env[key]?.trim() ?? '') : '';
  delete env[key];
  return v;
});
if (values.some(Boolean) && !values.every(Boolean))
  throw Error('LAF-Angaben unvollständig. Feature-ID, Token und Attestierung gemeinsam setzen.');
const header = 'native/windows/laf.generated.h';
const literal = (s) =>
  'L"' +
  [...Buffer.from(s, 'utf16le')].reduce(
    (out, b, i, bytes) =>
      i % 2 ? out + '\\x' + (b * 256 + bytes[i - 1]).toString(16).padStart(4, '0') : out,
    '',
  ) +
  '"';
writeFileSync(header, 'constexpr const wchar_t* credentials[]={' + values.map(literal).join(',') + '};\n');
try {
  const result = spawnSync(
    process.execPath,
    [
      require.resolve('node-gyp/bin/node-gyp.js'),
      'rebuild',
      '--directory=native/windows',
      '--arch=x64',
      '--target=' + devDependencies.electron,
      '--dist-url=https://electronjs.org/headers',
    ],
    { env, stdio: 'inherit' },
  );
  if (result.status !== 0) throw Error('Windows-Modul konnte nicht gebaut werden.');
  mkdirSync('out/native', { recursive: true });
  copyFileSync('native/windows/build/Release/windows.node', 'out/native/windows.node');
} finally {
  unlinkSync(header);
}
