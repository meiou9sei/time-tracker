// Style scoping guard: every rule in a screen's stylesheet must be tied to that screen's root class, so it can't leak onto other screens.
import fs from 'node:fs'
import path from 'node:path'
const dir = path.join(process.cwd(), 'src', 'styles')
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const ROOTS = { 'app.css': 'app', 'backfill.css': 'blitz', 'grid.css': 'grid-view', 'year.css': 'yearview', 'stats.css': 'stats', 'trends.css': 'trends', 'notes.css': 'notes-page', 'settings.css': 'settings', 'search.css': 'search-back', 'crash.css': 'crash' }
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '')
const selectorsOf = css => [...strip(css).matchAll(/(?:^|[;}{])\s*([^{};@]+?)\s*\{/g)].map(m => m[1]).filter(s => !/^(from|to|\d+%)$/.test(s))

for (const [file, root] of Object.entries(ROOTS)) {
  const sels = selectorsOf(fs.readFileSync(path.join(dir, file), 'utf8')).flatMap(s => s.split(','))
  const loose = sels.map(s => s.trim()).filter(s => !new RegExp(`\\.${root.replace(/-/g, '\\-')}(?![A-Za-z0-9_-])`).test(s))
  ok(`${file}: all ${sels.length} selectors are tied to .${root}`, loose.length === 0, 'not scoped: ' + loose.slice(0, 5).join(' | '))
}
const index = fs.readFileSync(path.join(dir, 'index.js'), 'utf8')
const imported = [...index.matchAll(/import '\.\/([^']+\.css)'/g)].map(m => m[1])
const onDisk = fs.readdirSync(dir).filter(f => f.endsWith('.css'))
ok('every stylesheet on disk is loaded by index.js, and index.js loads nothing missing', onDisk.every(f => imported.includes(f)) && imported.every(f => onDisk.includes(f)), `disk=${onDisk} imported=${imported}`)
ok('base.css, themes.css and shared.css load first (everything else may build on them)', imported[0] === 'base.css' && imported[1] === 'themes.css' && imported[2] === 'shared.css')
const shared = selectorsOf(fs.readFileSync(path.join(dir, 'shared.css'), 'utf8')).flatMap(s => s.split(','))
const featureRoots = Object.values(ROOTS).filter(r => r !== 'app')
ok('shared.css never names a single screen\'s root (it is for pieces several screens use)', !shared.some(s => featureRoots.some(r => new RegExp(`\\.${r}(?![A-Za-z0-9_-])`).test(s))))
ok('no leftover monolithic stylesheet', !fs.existsSync(path.join(dir, 'app.old.css')) && fs.readFileSync(path.join(dir, 'app.css'), 'utf8').includes('App shell'))
process.exit(fails ? 1 : 0)
