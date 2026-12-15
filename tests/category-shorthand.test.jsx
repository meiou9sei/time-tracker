import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import * as C from '../src/utils/categories.js'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const wait = ms => act(async () => { await new Promise(r => setTimeout(r, ms)) })

// ---- the rule
const lookup = C.buildLookup(C.sortGenres(C.DEFAULT_GENRES))
ok('"42" means 4.2, "81" means 8.1, "11" means 1.1', C.resolveTyped(lookup, '42') === '4.2' && C.resolveTyped(lookup, '81') === '8.1' && C.resolveTyped(lookup, '11') === '1.1')
ok('the dotted form still works', C.resolveTyped(lookup, '4.2') === '4.2' && C.resolveTyped(lookup, ' 8.1 ') === '8.1')
ok('things that are not a category give null (no such sub, a lone digit, text, empty)', ['49', '4', '99', 'abc', '', '4.', '.2'].every(t => C.resolveTyped(lookup, t) === null))
const amb = C.buildLookup([{ id: '1', name: 'A', color: '#e53935', subs: [{ id: '1.11', name: 'x' }] }, { id: '11', name: 'B', color: '#22c55e', subs: [{ id: '11.1', name: 'y' }] }])
ok('an ambiguous shorthand (111 = 1.11 or 11.1) is not guessed', C.resolveTyped(amb, '111') === null && C.resolveTyped(amb, '11.1') === '11.1')
const wk = { ...lookup, '12': { id: '12' } }
ok('an exact id always wins over the shorthand', C.resolveTyped(wk, '12') === '12')

// ---- Grid dropdown
w.localStorage.clear()
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
await click(btn('▦ Grid'))
const box = host.querySelector('.grid-scroll')
const cell = (r, c) => host.querySelectorAll('tbody tr')[r].querySelector(`td[data-c="${c}"]`)
const ptr = el => act(async () => { const e = new w.Event('pointerdown', { bubbles: true, cancelable: true }); Object.assign(e, { pointerType: 'mouse', button: 0, shiftKey: false }); el.dispatchEvent(e) })
const key = (k, extra = {}, target = box) => act(async () => { target.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })) })
const where = () => host.querySelector('td.active')?.dataset.c
await ptr(cell(3, 12))
await key('4'); await key('2', {}, host.querySelector('.dd input'))   // first digit opens the list with "4"; type the second into it
const inp = host.querySelector('.dd input')
await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(inp), 'value').set.call(inp, '42'); inp.dispatchEvent(new w.Event('input', { bubbles: true })) })
ok('typing 42 puts 4.2 first in the list', host.querySelector('.dd-item')?.textContent.includes('4.2'), host.querySelector('.dd-item')?.textContent)
await key('Enter', {}, host.querySelector('.dd input'))
ok('Enter fills the cell with 4.2 and moves on', cell(3, 12).textContent.includes('4.2') && where() === '13', cell(3, 12).textContent + ' ' + where())
// phone "Done"
await key('8'); const i2 = host.querySelector('.dd input')
await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i2), 'value').set.call(i2, '81'); i2.dispatchEvent(new w.Event('input', { bubbles: true })) })
await act(async () => { i2.focus(); i2.blur() }); await wait(250)
ok('on a phone, typing 81 and pressing Done fills 8.1', cell(3, 13).textContent.includes('8.1') && !host.querySelector('.dd'), cell(3, 13).textContent)

// ---- Backfill
const day = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
await click(btn('⚡ Backfill'))
const press = async (k, target = document.body) => act(async () => { target.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) })
await press('4'); await press('2')
const line = host.querySelector('.qf').textContent
ok('Backfill: typing 42 shows it means 4.2 (Bouldering) and that Enter fills', /4\.2/.test(line) && /Bouldering/.test(line) && /Enter/.test(line), line.slice(0, 80))
const before = host.querySelectorAll('.ds-c.run').length
await press('Enter')
ok('…and Enter fills it', host.querySelector('.qf-typed') === null, host.querySelector('.qf').textContent.slice(0, 60))
await press('4'); await press('9')
ok('a number that is not a category still says so', /no category/.test(host.querySelector('.qf').textContent))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
