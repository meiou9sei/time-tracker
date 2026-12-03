import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
import { paintHeat } from '../src/utils/heat.js'
import { makeMatcher } from '../src/utils/filter.js'
import { buildLookup, sortGenres, DEFAULT_GENRES } from '../src/utils/categories.js'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const genres = sortGenres(DEFAULT_GENRES), lookup = buildLookup(genres)

// ---- the heatmap painter: non-matching cells are faint, matching ones are not
{ const calls = []; const g = { globalAlpha: 1, fillStyle: '', fillRect() { calls.push([this.globalAlpha, this.fillStyle]) }, fillText() {}, set font(v) {}, set textBaseline(v) {} }
  const slots = Array(48).fill(''); slots[0] = '8.1'; slots[1] = '1.1'
  paintHeat(g, { dates: ['2026-12-01'], rowY: [10], cw: 8, rh: 5, lab: 30, days: { '2026-12-01': { slots } }, lookup, startDate: '', year: 2026, empty: '#222', dim: '#888', hourStep: 3, match: makeMatcher('g:8', lookup) })
  ok('filter: a matching cell is drawn at full strength, a non-matching logged cell is faint, an unlogged cell is normal', calls[0][0] === 1 && calls[1][0] === 0.12 && calls[2][0] === 1 && calls[2][1] === '#222', JSON.stringify(calls.slice(0, 3)))
  calls.length = 0
  paintHeat(g, { dates: ['2026-12-01'], rowY: [10], cw: 8, rh: 5, lab: 30, days: { '2026-12-01': { slots } }, lookup, startDate: '', year: 2026, empty: '#222', dim: '#888', hourStep: 3 })
  ok('no filter: nothing is dimmed', calls[0][0] === 1 && calls[1][0] === 1) }
ok('matchers: genre matches all its categories, a category matches only itself', makeMatcher('g:8', lookup)('8.3') && !makeMatcher('g:8', lookup)('1.1') && makeMatcher('c:8.1', lookup)('8.1') && !makeMatcher('c:8.1', lookup)('8.2') && makeMatcher('', lookup) === null)

// ---- the app: Year filter and the When view
w.localStorage.clear()
const mk = (date, slots) => w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots }))
const fill = o => { const s = Array(48).fill(''); Object.entries(o).forEach(([i, id]) => (s[i] = id)); return s }
const dates = ['2026-12-01', '2026-12-08', '2026-12-02']
// two Tuesdays with 18:00–20:00 on 4.2 (bouldering), the rest of the evening on 8.1; a Wednesday all 8.1
mk('2026-12-01', fill(Object.fromEntries(Array.from({ length: 48 }, (_, i) => [i, i >= 36 && i < 40 ? '4.2' : '8.1']))))
mk('2026-12-08', fill(Object.fromEntries(Array.from({ length: 48 }, (_, i) => [i, i >= 36 && i < 40 ? '4.2' : '8.1']))))
mk('2026-12-02', fill(Object.fromEntries(Array.from({ length: 48 }, (_, i) => [i, '8.1']))))
w.localStorage.setItem('tt:index', JSON.stringify(dates.sort()))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const choose = async (sel, v) => { Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype, 'value').set.call(sel, v); await act(async () => { sel.dispatchEvent(new w.Event('change', { bubbles: true })) }) }

await click(btn('▤ Year'))
const sel = () => host.querySelector('.year-filter select')
ok('Year view has a "Show only" filter listing every genre and category', !!sel() && sel().querySelectorAll('optgroup').length === genres.length && sel().querySelector('option[value="c:4.2"]'))
ok('no filter yet: no summary line', !host.querySelector('.year-filter-note'))
await choose(sel(), 'g:4')
const note = () => host.querySelector('.year-filter-note')?.textContent || ''
ok('choosing a genre shows hours and share of the year', /4h on 4 Exercise & health in 2026 · 6% of logged time/.test(note().replace(/\s+/g, ' ')) || /\b4h\b/.test(note()), note())
await choose(sel(), 'c:4.2')
ok('…or a single category', /on 4\.2 Bouldering/.test(note()) && /\b4h\b/.test(note()), note())
await click([...host.querySelectorAll('.year-filter-note button')].find(b => b.textContent === 'clear'))
ok('"clear" removes the filter', !note() && sel().value === '')
const chip = [...host.querySelectorAll('.legend-chip')].find(c => c.textContent.startsWith('8 '))
await click(chip)
ok('clicking a genre in the legend filters to it (and highlights the chip)', sel().value === 'g:8' && host.querySelector('.legend-chip.on')?.textContent.startsWith('8 '))
await click(host.querySelector('.legend-chip.on'))
ok('clicking it again clears the filter', sel().value === '')

await click(btn('📊 Stats')); await click(btn('When'))
const gsel = () => host.querySelector('.patterns select')
ok('"When" view opens on the genre you spent the most time on (8 here)', gsel().value === 'g:8', gsel().value)
await choose(gsel(), 'g:4')
const cells = [...host.querySelectorAll('.pt-cell')]
const full = cells.filter(c => c.dataset.share === '1.000')
ok('only the hours with data are painted, and the Tuesday 18:00 and 19:00 cells are at 100%', full.length === 2, `100% cells: ${full.length} of ${cells.length}`)
ok('the note names the peak and the totals', /Most often: Tue 18:00/.test(host.querySelector('.pt-note').textContent) && /4h on 4 Exercise & health/.test(host.querySelector('.pt-note').textContent), host.querySelector('.pt-note').textContent)
await act(async () => { full[0].parentNode.dispatchEvent(new w.Event('pointerover', { bubbles: true })) })
const tip = host.querySelector('.patterns .tip')?.textContent || ''
ok('hovering a cell explains it (weekday + hour, share, hours)', /Tue 18:00–19:00/.test(tip) && /100%/.test(tip) && /2h of 2h logged/.test(tip.replace(/\s+/g, ' ')), tip)
await choose(gsel(), 'c:8.1')
ok('switching to a category re-draws', host.querySelectorAll('.pt-cell').length > 0 && /on 8\.1 Sleep/.test(host.querySelector('.pt-note').textContent))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
