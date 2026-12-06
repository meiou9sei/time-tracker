import { w, errors } from './setup.js'
import { allCss } from './css.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import fs from 'node:fs'
import App from '../src/App.jsx'
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return local(d) }
const TODAY = day(0), Y1 = day(1), Y2 = day(2), Y3 = day(3)
// load the real stylesheet so computed styles reflect the cascade
const st = document.createElement('style'); st.textContent = allCss(); document.head.appendChild(st)
const mk = (date, o) => w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: Array(48).fill(''), ...o }))
w.localStorage.clear()
mk(Y3, { notes: 'old note' })
w.localStorage.setItem('tt:index', JSON.stringify([Y3]))
w.localStorage.setItem('tt:fields', JSON.stringify([{ id: 'notes', name: 'Notes', type: 'text' }, { id: 'hap', name: 'Happiness', type: 'number' }, { id: 'gym', name: 'Gym', type: 'yesno' }]))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const setVal = async (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); await act(async () => { el.dispatchEvent(new w.Event('input', { bubbles: true })) }) }
const td = (date, col) => [...host.querySelectorAll('tbody tr')].find(r => r.firstChild.textContent === date.slice(5))?.querySelector(`td[data-c="${col}"]`)
const bg = (date) => td(date, 48).style.background
const isRed = s => /rgb\(192, 57, 43\)/.test(s), isGreen = s => /rgb\(31, 157, 85\)/.test(s)
const cfg = () => JSON.parse(w.localStorage.getItem('tt:fields')).find(f => f.id === 'notes')
let fails = 0
const ok = (n, c, extra = '') => { console.log(c ? 'OK  ' : 'FAIL', n, extra); if (!c) fails++ }
await act(async () => { root.render(<App />) })
await click(btn('⚙ Settings')); await click(btn('Day fields'))
const row = name => [...host.querySelectorAll('.field-edit')].find(r => r.querySelector('input[aria-label="field name"]').value === name)

// --- spacing: the checkboxes/boxes must NOT be stretched by ".field-edit input"
const cs = el => w.getComputedStyle(el)
const box1 = row('Gym').querySelector('.field-grad input[type=checkbox]')
ok('checkbox is a small fixed-size box (width 16px, no flex-grow, no 140px min-width)', cs(box1).width === '16px' && (cs(box1).flexGrow || '0') === '0' && cs(box1).minWidth === '0px', `width=${cs(box1).width} flex-grow=${cs(box1).flexGrow} min-width=${cs(box1).minWidth}`)
const nameBox = row('Gym').querySelector('input[aria-label="field name"]')
ok('field-name box still stretches (min-width 140px, flex 1)', cs(nameBox).minWidth === '140px')
await click(row('Happiness').querySelector('.field-grad input[type=checkbox]'))   // turn coloring on to reveal min/max
const mm = row('Happiness').querySelector('.grad-range input')
ok('min/max boxes are narrow (56px, no 140px min-width)', cs(mm).width === '56px' && cs(mm).minWidth === '0px', `width=${cs(mm).width} min-width=${cs(mm).minWidth}`)

// --- text coloring with a start date
const tick = () => row('Notes').querySelector('.field-grad input[type=checkbox]')
await click(tick())
const dateInput = () => row('Notes').querySelector('input[type=date]')
ok('turning it on adds a "Start from" date defaulting to today', cfg().fillColor === true && cfg().fillFrom === TODAY && dateInput()?.value === TODAY, `fillFrom=${cfg().fillFrom}`)
await click(btn('▦ Grid'))
ok('yesterday (empty, before start) is NOT red', !isRed(bg(Y1)), JSON.stringify(bg(Y1)))
ok('the day before (empty) is NOT red', !isRed(bg(Y2)))
ok('an old day WITH text is still green', isGreen(bg(Y3)), bg(Y3))
ok('today (empty, on the start date) IS red', isRed(bg(TODAY)))
await click(btn('⚙ Settings')); await click(btn('Day fields'))
await setVal(dateInput(), Y2)
ok('moving the start date back saved', cfg().fillFrom === Y2)
await click(btn('▦ Grid'))
ok('start = 2 days ago: yesterday now red, 2 days ago red', isRed(bg(Y1)) && isRed(bg(Y2)))
ok('…but 3 days ago (has text) stays green', isGreen(bg(Y3)))
await click(btn('⚙ Settings')); await click(btn('Day fields'))
await click(btn('Color all days'))
ok('"Color all days" clears the start date', (cfg().fillFrom || '') === '' && !dateInput()?.value)
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
