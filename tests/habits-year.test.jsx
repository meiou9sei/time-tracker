import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { habitCell, habitSummary, habitText, numberRange } from '../src/utils/habits.js'
import YearView from '../src/components/YearView.jsx'
import * as C from '../src/utils/categories.js'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const ctx = { today: '2026-12-15', range: { min: 60, max: 100 } }
const yn = { id: 'ex', name: 'Exercise', type: 'yesno' }, flip = { ...yn, flip: true }
ok('yes is green, no is red, neutral purple, blank nothing', habitCell(yn, 'y', '2026-03-01', ctx).bg === '#1f9d55' && habitCell(yn, 'n', '2026-03-01', ctx).bg === '#c0392b' && habitCell(yn, 'm', '2026-03-01', ctx).bg === '#7c3aed' && habitCell(yn, '', '2026-03-01', ctx) === null)
ok('"flip" swaps the colors (a bad habit: no is green)', habitCell(flip, 'y', 'x', ctx).bg === '#c0392b' && habitCell(flip, 'n', 'x', ctx).bg === '#1f9d55')
const wt = { id: 'weight', name: 'Weight', type: 'number' }
ok('a number field without a gradient shades the accent by where it sits in the year\'s range', habitCell(wt, '60', 'x', ctx).alpha === 0.2 && habitCell(wt, '100', 'x', ctx).alpha === 1 && Math.abs(habitCell(wt, '80', 'x', ctx).alpha - 0.6) < 1e-9)
ok('a number field with a gradient uses red→green', /^#/.test(habitCell({ ...wt, gradient: { on: true, min: 1, max: 10 } }, '10', 'x', ctx).bg) && habitCell({ ...wt, gradient: { on: true, min: 1, max: 10 } }, '10', 'x', ctx).alpha === 1)
ok('blank and non-numeric numbers show nothing', habitCell(wt, '', 'x', ctx) === null && habitCell(wt, 'abc', 'x', ctx) === null)
const tx = { id: 'notes', name: 'Notes', type: 'text' }
ok('text: filled is green, blank is empty (unless the field turns on red-for-missing)', habitCell(tx, 'hi', 'x', ctx).bg === '#1f9d55' && habitCell(tx, '', 'x', ctx) === null && habitCell({ ...tx, fillColor: true }, '', '2026-12-01', ctx).bg === '#c0392b' && habitCell({ ...tx, fillColor: true }, '', '2026-12-20', ctx) === null)
const days = { '2026-01-01': { ex: 'y', weight: '70', notes: 'a' }, '2026-01-02': { ex: 'y', weight: '90' }, '2026-01-03': { ex: 'n', weight: '' } }
const dates = Object.keys(days)
ok('number range covers only days that have a value', JSON.stringify(numberRange(wt, dates, days)) === '{"min":70,"max":90}')
ok('summaries', habitSummary(yn, dates, days) === '✓ 2 · ✗ 1' && habitSummary(wt, dates, days) === 'avg 80 · 2 days' && habitSummary(tx, dates, days) === '1 day' && habitSummary(wt, [], {}) === 'no data')
ok('readout text', habitText(yn, 'y') === 'Yes' && habitText(wt, '') === '—' && habitText(tx, 'x'.repeat(80)).length === 61)

// on screen
const g = C.sortGenres(C.DEFAULT_GENRES), lookup = C.buildLookup(g)
const fields = [yn, wt, tx]
const mk = (o = {}) => ({ genres: g, lookup, days, fields, reflections: {}, setReflection() {}, startDate: '', viewYear: 2026, onOpen: (d, c) => (opened = [d, c]), ...o })
let opened = null
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => root.render(<YearView {...mk()} />))
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
ok('starts on the Time heatmap', !!host.querySelector('canvas') && !host.querySelector('.habit-heat'))
await click(btn('Habits'))
ok('Habits shows one strip per day field and no time canvas', host.querySelectorAll('.habit-strip').length === 3 && !host.querySelector('canvas') && !btn('📷 Save image'))
const sq = d => host.querySelector(`.habit-strip:nth-of-type(1) [data-date="${d}"]`)
ok('every day of 2026 is a square (365 per strip)', host.querySelector('.habit-grid').children.length === 365)
ok('1 Jan 2026 is a Thursday: row 4 of the first week; 5 Jan (Monday) starts week 2', sq('2026-01-01').style.gridRow === '4' && sq('2026-01-01').style.gridColumn === '1' && sq('2026-01-05').style.gridRow === '1' && sq('2026-01-05').style.gridColumn === '2', `${sq('2026-01-01').style.gridRow} ${sq('2026-01-05').style.gridColumn}`)
ok('colors: a yes is green, a no is red, an untouched day uses the empty color', /31, 157, 85|#1f9d55/i.test(sq('2026-01-01').style.background) && /192, 57, 43|#c0392b/i.test(sq('2026-01-03').style.background) && !sq('2026-02-01').style.background)
await act(async () => { sq('2026-01-03').dispatchEvent(new w.MouseEvent('pointerover', { bubbles: true })) })
ok('hovering a square reads out that day', /Exercise: No/.test(host.querySelector('.habit-read').textContent) && /2026-01-03/.test(host.querySelector('.habit-read').textContent), host.querySelector('.habit-read').textContent)
await click(btn('Open in grid ›'))
ok('…and opens it in the Grid', opened?.[0] === '2026-01-03')
await act(async () => { const s = host.querySelector('select[aria-label="Habit"]'); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(s), 'value').set.call(s, 'weight'); s.dispatchEvent(new w.Event('change', { bubbles: true })) })
ok('the picker narrows it to one field', host.querySelectorAll('.habit-strip').length === 1 && /Weight/.test(host.querySelector('.habit-strip h4').textContent))
await click(btn('‹'))
ok('the year arrows work in Habits (2025 starts on a Wednesday)', host.querySelector('h2').textContent === '2025' && host.querySelector('.habit-grid i').style.gridRow === '3', host.querySelector('.habit-grid i').style.gridRow)
await click(btn('Time'))
ok('switching back restores the Time heatmap', !!host.querySelector('canvas') && !host.querySelector('.habit-heat'))
await act(async () => root.render(<YearView {...mk({ fields: [], days: {} })} />)); await click(btn('Habits'))
ok('with no day fields it says so instead of crashing', /No day fields yet/.test(host.textContent))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
