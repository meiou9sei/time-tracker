import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: 800 } }]) } disconnect() {} }
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
const mkDay = (date, o) => w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: Array(48).fill(''), ...o }))
async function session(name, setup, fn) {
  w.localStorage.clear(); setup()
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
  const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
  console.log('--', name)
  try { await fn({ host, btn, click }) } catch (e) { ok(name + ' crashed', false, e.stack.split('\n').slice(0, 3).join(' | ')) }
  await act(async () => root.unmount()); host.remove()
}
const savedFields = () => JSON.parse(w.localStorage.getItem('tt:fields') || 'null')
const setVal = async (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); await act(async () => { el.dispatchEvent(new w.Event('input', { bubbles: true })) }) }

await session('Settings: Notes is locked', () => {}, async ({ host, btn, click }) => {
  await click(btn('⚙ Settings')); await click(btn('Day fields'))
  const row = name => [...host.querySelectorAll('.field-edit')].find(r => r.querySelector('input[aria-label="field name"]').value === name)
  const n = row('Notes')
  ok('Notes row: delete button is disabled, type selector is disabled', n.querySelector('button[aria-label="delete field"]').disabled && n.querySelector('select[aria-label="field type"]').disabled)
  ok('other fields can still be deleted and retyped', !row('Weight (lb)').querySelector('button[aria-label="delete field"]').disabled && !row('Weight (lb)').querySelector('select').disabled)
  await click(n.querySelector('button[aria-label="delete field"]'))
  ok('clicking the disabled delete does nothing', savedFields() === null || savedFields().some(f => f.id === 'notes'))
  await setVal(n.querySelector('input[aria-label="field name"]'), 'Journal')
  ok('it can be renamed (id stays "notes")', savedFields().find(f => f.id === 'notes').name === 'Journal')
  const idx = () => savedFields().findIndex(f => f.id === 'notes')
  const i0 = idx(); await click(row('Journal').querySelector('button[aria-label="move up"]'))
  ok('it can be moved', idx() === i0 - 1, `${i0} → ${idx()}`)
})

await session('Older setup that had deleted Notes (or made it a Number): it comes back as Text', () => {
  w.localStorage.setItem('tt:fields', JSON.stringify([{ id: 'happiness', name: 'Happiness', type: 'number' }, { id: 'weight', name: 'Weight', type: 'number' }]))
}, async ({ host, btn, click }) => {
  await click(btn('⚙ Settings')); await click(btn('Day fields'))
  const names = [...host.querySelectorAll('.field-edit input[aria-label="field name"]')].map(i => i.value)
  ok('Notes field was added back at the end', names.join(',') === 'Happiness,Weight,Notes', names.join(','))
})
await session('Notes saved as a Number gets corrected to Text', () => {
  w.localStorage.setItem('tt:fields', JSON.stringify([{ id: 'notes', name: 'Notes', type: 'number' }]))
}, async ({ host, btn, click }) => {
  await click(btn('⚙ Settings')); await click(btn('Day fields'))
  ok('type is Text and locked', host.querySelector('.field-edit select').value === 'text' && host.querySelector('.field-edit select').disabled)
})

// ---- Year readout. 800px wide -> cw 15, rh 8 (see YearView). Dec 15 2026 is row 348 (fixed test clock).
const rowY = (r, month) => 16 + r * 8 + (month - 1) * 6
await session('Year view: the readout shows the day\'s Notes', () => {
  mkDay('2026-12-15', { notes: 'Climbed with friends, then a long dinner. Felt really good about the week.' })
  mkDay('2026-12-14', {})
  w.localStorage.setItem('tt:index', JSON.stringify(['2026-12-14', '2026-12-15']))
}, async ({ host, btn, click }) => {
  await click(btn('▤ Year'))
  const canvas = host.querySelector('canvas')
  const tapDay = async (r, month) => act(async () => { canvas.dispatchEvent(new w.MouseEvent('click', { bubbles: true, clientX: 34 + 10 * 15 + 3, clientY: rowY(r, month) + 3 })) })
  const l3 = () => host.querySelector('.yr-l3'), l1 = () => host.querySelector('.yr-l1').textContent
  ok('before tapping anything the readout has the 3 reserved lines (nothing jumps) and the third is empty', !!host.querySelector('.yr-l2') && !!l3() && l3().textContent === '')
  await tapDay(348, 12)
  ok('tapping Dec 15 selects that day', /2026-12-15/.test(l1()), l1().slice(0, 40))
  ok("…and the readout shows that day's Notes text", l3().textContent.startsWith('📝 Climbed with friends') && l3().textContent.includes('about the week'), l3().textContent.slice(0, 60))
  ok('long text is clamped to two lines (full text kept in the tooltip)', l3().title.includes('about the week'))
  await tapDay(347, 12)
  ok('a day with no note: the line is just empty (same height)', /2026-12-14/.test(l1()) && l3().textContent === '')
})
await session('Renaming Notes does not break the readout', () => {
  w.localStorage.setItem('tt:fields', JSON.stringify([{ id: 'notes', name: 'Journal', type: 'text' }]))
  mkDay('2026-12-15', { notes: 'renamed field text' }); w.localStorage.setItem('tt:index', JSON.stringify(['2026-12-15']))
}, async ({ host, btn, click }) => {
  await click(btn('▤ Year'))
  await act(async () => { host.querySelector('canvas').dispatchEvent(new w.MouseEvent('click', { bubbles: true, clientX: 34 + 10 * 15 + 3, clientY: rowY(348, 12) + 3 })) })
  ok('still shows the text', host.querySelector('.yr-l3').textContent.includes('renamed field text'))
})
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
