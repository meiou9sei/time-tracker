import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: 800 } }]) } disconnect() {} }
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
const mkDay = (date, o) => w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: Array(48).fill(''), ...o }))
w.localStorage.clear()
const seeds = { '2026-12-14': 'Rest day, caught up on laundry', '2026-12-02': 'Started the new project at work', '2026-11-20': 'Climbing with friends, big dinner after', '2026-11-21': '   ', '2026-11-22': '' }
Object.entries(seeds).forEach(([d, t]) => mkDay(d, { notes: t })); mkDay('2026-10-05', { weight: '160' })
w.localStorage.setItem('tt:index', JSON.stringify([...Object.keys(seeds), '2026-10-05'].sort()))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const setVal = async (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); await act(async () => { el.dispatchEvent(new w.Event('input', { bubbles: true })) }) }
await click(btn('📝 Notes'))
ok('Notes tab has a "Daily notes (3)" button (blank/whitespace notes and days without notes not counted)', !!btn('Daily notes (3)'), [...host.querySelectorAll('.seg button')].map(b => b.textContent).join(' | '))
await click(btn('Daily notes (3)'))
const rows = () => [...host.querySelectorAll('.dn-row')]
ok('lists the 3 days, newest first', rows().length === 3 && rows()[0].textContent.includes('Rest day') && rows()[1].textContent.includes('new project') && rows()[2].textContent.includes('Climbing'), rows().map(r => r.textContent.slice(0, 22)).join(' / '))
const months = [...host.querySelectorAll('.dn-month')].map(m => m.textContent)
ok('grouped under month headings', months.join(',') === 'December 2026,November 2026', months.join(','))
ok('each row shows the weekday + date', /Mon 14|Tue 14/.test(rows()[0].querySelector('.cn-where').textContent), rows()[0].querySelector('.cn-where').textContent)
ok('count line', host.querySelector('.cell-notes small').textContent.includes('3 of 3'))
await setVal(host.querySelector('input[type=search]'), 'project')
ok('search filters by text and highlights the match', rows().length === 1 && rows()[0].querySelector('mark')?.textContent.toLowerCase() === 'project' && host.querySelector('.cell-notes small').textContent.includes('1 of 3'))
await setVal(host.querySelector('input[type=search]'), '2026-11')
ok('search also matches a date fragment', rows().length === 1 && rows()[0].textContent.includes('Climbing'))
await setVal(host.querySelector('input[type=search]'), '')
await click(rows()[2])                                         // the Nov 20 note
ok('tapping a row opens the Grid on that day (November 2026)', /November 2026/.test(host.querySelector('.grid-toolbar h2')?.textContent || ''), host.querySelector('.grid-toolbar h2')?.textContent)
const active = host.querySelector('td.cell.active')
const row = active?.closest('tr')
ok("…with the cursor on that day's Notes cell", !!active && row.firstChild.textContent === '11-20' && active.dataset.c === '52', `row=${row?.firstChild.textContent} col=${active?.dataset.c}`)
ok('…and it shows the note text', active?.textContent.includes('Climbing with friends'))
// empty state
w.localStorage.clear(); await act(async () => root.unmount())
const host2 = document.createElement('div'); document.body.appendChild(host2); const root2 = createRoot(host2)
await act(async () => { root2.render(<App />) })
const b2 = t => [...host2.querySelectorAll('button')].find(x => x.textContent.trim() === t)
await act(async () => { b2('📝 Notes').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
await act(async () => { b2('Daily notes (0)').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
ok('empty state explains how to add one', host2.textContent.includes('No daily notes yet'))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
