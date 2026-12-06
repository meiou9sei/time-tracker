import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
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

import App from '../src/App.jsx'
import CategoryDropdown from '../src/components/CategoryDropdown.jsx'
w.localStorage.clear()
// an existing setup saved before descriptions existed
w.localStorage.setItem('tt:genres', JSON.stringify(sortGenres(DEFAULT_GENRES).map(g => ({ id: g.id, name: g.name, color: g.color, subs: g.subs.map(s => ({ id: s.id, name: s.name })) }))))
const setVal = async (el, v) => { const proto = Object.getPrototypeOf(el); Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); await act(async () => { el.dispatchEvent(new w.Event('input', { bubbles: true })) }) }
await mount('Settings → Categories: starter button, typing a description, saved', <App />, async h => {
  await click(h, '⚙ Settings'); await click(h, 'Categories')
  const before = h.querySelectorAll('input.desc').length
  const sb = [...h.querySelectorAll('button')].find(b => b.textContent.startsWith('Fill in my starter descriptions'))
  if (!sb) throw new Error('starter button missing')
  await act(async () => { sb.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
  const filled = [...h.querySelectorAll('input.desc')].filter(i => i.value).length
  if (filled < 10) throw new Error('expected ~12 filled descriptions, got ' + filled)
  if ([...h.querySelectorAll('button')].some(b => b.textContent.startsWith('Fill in my starter'))) throw new Error('button should disappear once filled')
  const first = h.querySelector('input[aria-label="category 3.1 description"]')
  await setVal(first, 'Duolingo + reading')
  const saved = JSON.parse(w.localStorage.getItem('tt:genres')).find(g => g.id === '3').subs.find(s => s.id === '3.1').desc
  if (saved !== 'Duolingo + reading') throw new Error('typed description not saved: ' + saved)
  console.log('     description inputs:', before, '| filled by starter button:', filled, '| typed text saved to storage: yes')
})
await mount('Category dropdown shows descriptions', <CategoryDropdown genres={sortGenres(DEFAULT_GENRES)} lookup={buildLookup(sortGenres(DEFAULT_GENRES))} anchor={{ left: 10, top: 100, bottom: 120 }} onPick={noop} onClose={noop} />, async h => {
  if (!h.textContent.includes('Emotionally sad times')) throw new Error('0.2 description not shown in dropdown')
})
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close()
process.exit(process.exitCode || 0)
