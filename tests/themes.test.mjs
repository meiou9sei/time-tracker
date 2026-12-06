// Every visual style must define every color variable, and keep text readable (measured with the standard contrast formula).
import fs from 'node:fs'
import path from 'node:path'
import { FUN_THEMES, BASIC_THEMES, isKnownTheme } from '../src/utils/themes.js'
const dir = path.join(process.cwd(), 'src', 'styles')
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }

const css = ['base.css', 'themes.css'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '')
const themes = {}
for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const sel = m[1].trim(), id = sel.match(/^(?::root,\s*)?\[data-theme="([a-z]+)"\]\s*$/)?.[1] || (sel === ':root' ? 'dark' : null)
  if (!id) continue
  const vars = Object.fromEntries([...m[2].matchAll(/(--[a-z-]+|color-scheme)\s*:\s*([^;]+);/g)].map(d => [d[1], d[2].trim()]))
  themes[id] = { ...(themes[id] || {}), ...vars }
}
const REQUIRED = Object.keys(themes.dark).filter(k => k !== '--font' && k !== '--radius')       // everything dark defines is required of every style
const ids = ['dark', 'light', ...FUN_THEMES.map(t => t.id)]
ok(`all ${ids.length} styles exist in the CSS`, ids.every(id => themes[id]), ids.filter(id => !themes[id]).join())
for (const id of ids) { const missing = REQUIRED.filter(k => !(k in themes[id])); ok(`${id}: defines all ${REQUIRED.length} variables`, !missing.length, 'missing: ' + missing.join(' ')) }
ok('every fun style sets its own font and corner radius', FUN_THEMES.every(t => themes[t.id]['--font'] && themes[t.id]['--radius']))
ok('dark is the default and has a font + radius for the others to override', themes.dark['--font'] && themes.dark['--radius'])

const lum = hex => { const h = hex.replace('#', ''); const f = h.length === 3 ? [...h].map(c => c + c) : [h.slice(0, 2), h.slice(2, 4), h.slice(4, 6)]; const [r, g, b] = f.map(x => parseInt(x, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const worst = []
for (const id of ids) {
  const t = themes[id]
  const checks = [['text on page', t['--text'], t['--bg'], 4.5], ['text on panels', t['--text'], t['--panel'], 4.5], ['text on empty cells', t['--text'], t['--cell'], 4.5], ['text on today\'s row', t['--text'], t['--today'], 4.5],
    ['secondary text on panels', t['--dim'], t['--panel'], 4.0], ['secondary text on the page', t['--dim'], t['--bg'], 4.0], ['button text on the accent', t['--accent-fg'], t['--accent'], 4.5], ['accent against the page', t['--accent'], t['--bg'], 3.0]]
  const bad = checks.filter(([, fg, bg, min]) => ratio(fg, bg) < min)
  ok(`${id}: text is readable everywhere that matters (${checks.length} contrast checks)`, !bad.length, bad.map(([n, fg, bg, min]) => `${n} ${ratio(fg, bg).toFixed(2)} < ${min}`).join('; '))
  worst.push([id, Math.min(...checks.map(([, fg, bg]) => ratio(fg, bg)))])
}
console.log('     lowest contrast per style:', worst.map(([i, r]) => `${i} ${r.toFixed(1)}`).join(' · '))
ok('every fun style is listed with a name for Settings, and recognised when loading', FUN_THEMES.every(t => t.name && t.emoji && isKnownTheme(t.id)) && BASIC_THEMES.every(([k]) => isKnownTheme(k)) && !isKnownTheme('nonsense'))
process.exit(fails ? 1 : 0)
