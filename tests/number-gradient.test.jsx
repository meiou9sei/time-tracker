import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
const noop = () => {}
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const d0 = new Date(), d1 = new Date(d0); d1.setDate(d0.getDate() - 1)
const mk = (date, o) => w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: Array(48).fill(''), ...o }))
w.localStorage.clear()
const dates = [local(d0), local(d1)]
mk(dates[0], { happiness: '9', weight: '170' }); mk(dates[1], { happiness: '2', weight: '160' })
w.localStorage.setItem('tt:index', JSON.stringify(dates.sort()))
// a saved field list from before gradients existed (no `gradient` keys)
w.localStorage.setItem('tt:fields', JSON.stringify([{ id: 'happiness', name: 'Happiness', type: 'number' }, { id: 'weight', name: 'Weight (lb)', type: 'number' }, { id: 'notes', name: 'Notes', type: 'text' }]))

const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const cellBg = (date, col) => { const row = [...host.querySelectorAll('tbody tr')].find(r => r.firstChild.textContent === date.slice(5)); return row?.querySelector(`td[data-c="${col}"]`)?.style.background || '' }
let fails = 0
const ok = (n, c, extra = '') => { console.log(c ? 'OK  ' : 'FAIL', n, extra); if (!c) fails++ }

await act(async () => { root.render(<App />) })
await click(btn('▦ Grid'))
const HAP = 48, WEIGHT = 49
ok('happiness 9 is colored (green-ish) with no setup needed', /rgb\(|#/.test(cellBg(dates[1], HAP)) && cellBg(dates[1], HAP) !== '', cellBg(dates[1], HAP))
ok('happiness 2 and 9 have different colors', cellBg(dates[0], HAP) !== cellBg(dates[1], HAP))
ok('weight is NOT colored by default', cellBg(dates[1], WEIGHT) === '')

await click(btn('⚙ Settings')); await click(btn('Day fields'))
const boxes = () => [...host.querySelectorAll('.field-edit')]
const weightRow = () => boxes().find(r => r.querySelector('input[aria-label="field name"]').value === 'Weight (lb)')
const box = row => row.querySelector('.field-grad input[type=checkbox]')
ok('happiness shows "Color cells by value" already ticked', box(boxes()[0]).checked)
ok('weight shows it unticked', !box(weightRow()).checked)
await click(box(weightRow()))
const saved = () => JSON.parse(w.localStorage.getItem('tt:fields')).find(f => f.id === 'weight').gradient
ok('ticking weight pre-fills min/max from the values you logged (160–170)', saved()?.on === true && saved().min === 160 && saved().max === 170, JSON.stringify(saved()))
const range = weightRow().querySelectorAll('.grad-range input')
ok('min and max boxes are shown', range.length === 2 && range[0].value === '160' && range[1].value === '170')
// typed max below min is refused
w.alert = () => { globalThis.__alerted = true }; globalThis.alert = w.alert
const setVal = async (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); await act(async () => { el.dispatchEvent(new w.Event('input', { bubbles: true })) }); await act(async () => { el.dispatchEvent(new w.FocusEvent('focusout', { bubbles: true })) }) }
await setVal(weightRow().querySelectorAll('.grad-range input')[1], '100')
ok('max below min is refused with a message', globalThis.__alerted === true && saved().max === 170)
await setVal(weightRow().querySelectorAll('.grad-range input')[1], '180')
ok('valid max saved', saved().max === 180)
await click(box(weightRow()).closest('.field-grad').querySelectorAll('input[type=checkbox]')[1] ?? box(weightRow()))
await click(btn('▦ Grid'))
ok('weight now colored in the Grid', cellBg(dates[1], WEIGHT) !== '', cellBg(dates[1], WEIGHT))
// turn happiness off
await click(btn('⚙ Settings')); await click(btn('Day fields'))
await click(box(boxes()[0]))
await click(btn('▦ Grid'))
ok('happiness coloring can be turned off', cellBg(dates[1], HAP) === '')
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
