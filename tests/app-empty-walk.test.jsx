import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost:5173/time-tracker/', pretendToBeVisual: true })
const w = dom.window
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  try { globalThis[k] = w[k] } catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }) }
}
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true })
globalThis.matchMedia = w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe(el) { this.cb([{ contentRect: { width: 800 } }]) } disconnect() {} }
globalThis.IS_REACT_ACT_ENVIRONMENT = true
w.Element.prototype.scrollIntoView = function () {}
w.HTMLCanvasElement.prototype.getContext = () => new Proxy({ measureText: () => ({ width: 5 }) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true })
const errors = []
w.addEventListener('error', e => errors.push(e.error?.message || e.message))
const origErr = console.error; console.error = (...a) => { const m = String(a[0]); if (/Warning:|act\(/.test(m)) return; origErr(...a) }

const S = '../src/'
import { buildLookup, DEFAULT_GENRES, sortGenres } from '../src/utils/categories.js'
import { DEFAULT_FIELDS } from '../src/utils/cells.js'
import { emptyDay } from '../src/utils/storage.js'
import Stats from '../src/components/Stats.jsx'
import Trends from '../src/components/Trends.jsx'
import YearView from '../src/components/YearView.jsx'

const genres = sortGenres(DEFAULT_GENRES), lookup = buildLookup(genres), fields = DEFAULT_FIELDS, noop = () => {}
const y = new Date().getFullYear()
const today = new Date().toISOString().slice(0, 10)
const withData = { [today]: Object.assign(emptyDay(), { slots: emptyDay().slots.map((_, i) => ['1.1', '8.1', '', '4.2'][i % 4]), happiness: '7' }) }

async function mount(name, el, after) {
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  try {
    await act(async () => { root.render(el) })
    if (after) await after(host)
    await act(async () => {})
    console.log('OK  ', name)
  } catch (e) { console.log('FAIL', name, '→', e.message); process.exitCode = 1 }
  try { await act(async () => root.unmount()) } catch {}
}
const click = async (host, text) => { const b = [...host.querySelectorAll('button')].find(x => x.textContent.trim() === text); if (!b) throw new Error('no button ' + text); await act(async () => { b.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const props = days => ({ genres, lookup, days, viewYear: y, fields, startDate: '', reflections: {}, setReflection: noop })

await mount('Stats, NO data (page load)', <Stats {...props({})} />)
await mount('Stats, no data → click every view/mode', <Stats {...props({})} />, async h => { for (const t of ['Recap', 'Table', 'Charts', 'Week', 'Year', 'All', 'Categories', 'Month']) await click(h, t) })
await mount('Stats, data only in another month (current month empty)', <Stats {...props({ [`${y - 1}-03-05`]: withData[today] })} />)
await mount('Stats, WITH data → Table → Recap → back to Charts', <Stats {...props(withData)} />, async h => { for (const t of ['Table', 'Recap', 'Charts']) await click(h, t) })
await mount('Trends, no data', <Trends days={{}} viewYear={y} fields={fields} startDate="" />)
await mount('YearView, no data', <YearView {...props({})} onOpen={noop} />)
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
import App from '../src/App.jsx'
w.localStorage.clear()
await mount('WHOLE APP, empty data: click through every tab + every Settings sub-tab', <App />, async h => {
  for (const t of ['⚡ Backfill', '▦ Grid', '▤ Year', '📊 Stats', '📈 Trends', '📝 Notes', '⚙ Settings']) await click(h, t)
  for (const t of ['Day fields', 'Categories', 'Shortcuts', 'Data & history', 'General']) await click(h, t)
  for (const t of ['📊 Stats']) await click(h, t)
  for (const t of ['Recap', 'Table', 'Charts', 'Week', 'Year', 'All', 'Month']) await click(h, t)
  await click(h, '📝 Notes'); await click(h, 'Cell notes (0)'); await click(h, 'Scratchpad')
})
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close()
process.exit(process.exitCode || 0)
