import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Vercel asks about a folder by its bare name ("lab"), so "!lab/" never matches and the whole folder stays out.
test('folders are let back in without a trailing slash', async () => {
  const lines = (await readFile(new URL('../.vercelignore', import.meta.url), 'utf8')).split('\n').map(l => l.trim());
  assert.deepEqual(lines.filter(l => l.startsWith('!') && l.endsWith('/')), []);
  for (const folder of ['docs', 'semester', 'topology', 'lab', 'api', 'room']) assert.ok(lines.includes(`!${folder}`), folder);
});
