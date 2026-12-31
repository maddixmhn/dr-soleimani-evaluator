// The page with measured projects was empty on the live site: its data file was missing from the upload list.
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync, existsSync} from 'node:fs'
import path from 'node:path'

const all = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], {encoding: 'utf8'}).split('\n').filter(Boolean)
const ignored = new Set(execFileSync('git', ['-c', 'core.excludesFile=.vercelignore', 'ls-files', '-ci', '--exclude-from=.vercelignore'], {encoding: 'utf8'}).split('\n').filter(Boolean))
const live = all.filter(f => !ignored.has(f) && existsSync(f))

test('the pages of the site are in the upload', () => {
  for (const f of ['index.html', 'room/room.html', 'report/index.html', 'start/index.html', 'pictures/index.html', 'shell/shell.js', 'shell/shell.css', 'shell/menu.js', 'docs/projects/index.html', 'docs/projects/examples.js', 'login.html']) assert.ok(live.includes(f), f)
})
test('every module a published file imports is published too', () => {
  const missing = []
  for (const f of live.filter(f => /\.(m?js|html)$/.test(f) && !f.startsWith('api/'))) {
    const text = readFileSync(f, 'utf8')
    for (const m of text.matchAll(/(?:from\s*|import\s*\(?\s*|<script[^>]+src=)["']([^"'?#]+\.m?js)["']/g)) {
      if (/^https?:|^node:/.test(m[1]) || !/^[./]|^\w[\w/-]*\.m?js$/.test(m[1])) continue
      const to = m[1].startsWith('/') ? m[1].slice(1) : path.posix.join(path.posix.dirname(f), m[1])
      if (all.includes(to) && !live.includes(to)) missing.push(`${f} needs ${to}`)
    }
  }
  assert.deepEqual(missing, [])
})
