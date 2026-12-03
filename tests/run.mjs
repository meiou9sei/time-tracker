// `npm test` — runs every tests/*.test.jsx (bundled, in a simulated browser) and tests/*.test.mjs (plain logic) and reports.
// Each test file prints lines starting "OK" or "FAIL"; a file also fails if its process exits non-zero or times out.
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.join(here, '.out')
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true })
const only = process.argv.slice(2)                       // e.g. `npm test -- sync keys` runs just those
const files = readdirSync(here).filter(f => /\.test\.(jsx|mjs)$/.test(f)).sort().filter(f => !only.length || only.some(o => f.includes(o)))

async function prepare(f) {
  if (f.endsWith('.mjs')) return path.join(here, f)
  const outfile = path.join(out, f.replace(/\.jsx$/, '.mjs'))
  await build({ entryPoints: [path.join(here, f)], bundle: true, platform: 'node', format: 'esm', outfile, loader: { '.jsx': 'jsx' }, jsx: 'automatic', logLevel: 'error',
    external: ['jsdom', 'firebase/*', 'node:*'], banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" } })
  return outfile
}
function run(file, ms = 120000) {
  return new Promise(resolve => {
    const p = spawn(process.execPath, [file], { cwd: path.join(here, '..'), env: { ...process.env, FORCE_COLOR: '0' } })
    let buf = '', timedOut = false
    const t = setTimeout(() => { timedOut = true; p.kill('SIGKILL') }, ms)
    p.stdout.on('data', d => (buf += d)); p.stderr.on('data', d => (buf += d))
    p.on('close', code => { clearTimeout(t); resolve({ code, buf, timedOut }) })
  })
}

const results = []
let next = 0
async function worker() {
  while (next < files.length) {
    const f = files[next++]
    try {
      const file = await prepare(f)
      const r = await run(file)
      const lines = r.buf.split('\n')
      const ok = lines.filter(l => l.startsWith('OK')).length, fail = lines.filter(l => l.startsWith('FAIL'))
      results.push({ f, ok, fail, code: r.code, timedOut: r.timedOut, tail: lines.filter(l => l.trim() && !l.startsWith('OK')).slice(-6) })
    } catch (e) { results.push({ f, ok: 0, fail: [], code: 1, timedOut: false, tail: [String(e.message || e)], buildError: true }) }
  }
}
await Promise.all(Array.from({ length: 4 }, worker))

results.sort((a, b) => a.f.localeCompare(b.f))
let bad = 0, okTotal = 0
for (const r of results) {
  const failed = r.fail.length > 0 || r.code !== 0 || r.timedOut || r.ok === 0
  okTotal += r.ok
  if (failed) bad++
  console.log(`${failed ? '✗' : '✓'} ${r.f.padEnd(26)} ${String(r.ok).padStart(3)} passed${r.fail.length ? `, ${r.fail.length} FAILED` : ''}${r.timedOut ? '  (timed out)' : ''}${r.code && !r.fail.length ? `  (exit ${r.code})` : ''}`)
  if (failed) { r.fail.slice(0, 8).forEach(l => console.log('    ' + l.slice(0, 200))); if (!r.fail.length) r.tail.forEach(l => console.log('    ' + l.slice(0, 200))) }
}
console.log(`\n${okTotal} checks passed in ${results.length} files${bad ? ` — ${bad} file(s) FAILED` : ' — all good'}`)
rmSync(out, { recursive: true, force: true })
process.exit(bad ? 1 : 0)
