import { w, errors } from './setup.js'
import { allCss } from './css.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import fs from 'node:fs'
import App from '../src/App.jsx'
const css = allCss()
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const YEST = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return local(d) })()
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: 800 } }]) } disconnect() {} }
const mk = (date, slots) => { const s = Array(48).fill(''); Object.entries(slots).forEach(([i, id]) => (s[i] = id)); w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: s })) }
const stored = (date, i) => JSON.parse(w.localStorage.getItem('tt:day:' + date) || '{"slots":[]}').slots[i]
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
w.localStorage.clear(); mk(YEST, { 14: '8.1', 15: '8.1', 16: '1.1', 17: '1.1', 18: '3.1', 19: '3.1', 20: '2.1' }); w.localStorage.setItem('tt:index', JSON.stringify([YEST]))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
await click(btn('⚡ Backfill'))
const cells = () => [...host.querySelectorAll('.ds-c')]
const runs = () => cells().filter(c => c.classList.contains('run')).map(c => c.title.slice(0, 5))
const press = async (key, extra = {}, target = document.body) => { let ev; await act(async () => { ev = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }); target.dispatchEvent(ev) }); return ev }
const typedText = () => host.querySelector('.qf-typed b')?.textContent ?? ''
const qf = () => host.querySelector('.qf').textContent

ok('starts at the first unfilled slot (10:30)', JSON.stringify(runs()) === '["10:30"]')
const e1 = await press('ArrowLeft')
ok('← moves the fill point back (onto filled 10:00) and the page does not scroll', JSON.stringify(runs()) === '["10:00"]' && e1.defaultPrevented, JSON.stringify(runs()))
await press('ArrowRight'); await press('ArrowRight')
ok('→ moves it forward (10:30, then 11:00)', JSON.stringify(runs()) === '["11:00"]', JSON.stringify(runs()))
await press('ArrowLeft'); await press('ArrowLeft')                    // back onto 10:00 (a filled slot) for the typed-fill test
ok('typing nothing yet shows the hint line', qf().includes('type a number, then Enter'))
await press('8'); await press('.'); await press('1')
ok('typed digits appear in the line with the matching category name + "Enter fills"', typedText() === '8.1' && qf().includes('Sleep') && qf().includes('Enter'), qf().slice(0, 50))
await press('Enter')
ok('Enter fills the outlined slot (10:00, was 2.1) with 8.1', stored(YEST, 20) === '8.1', `stored=${stored(YEST, 20)}`)
ok('…clears what you typed and steps on to 10:30', typedText() === '' && JSON.stringify(runs()) === '["10:30"]', JSON.stringify(runs()))
await press('4'); await press('.'); await press('2'); await press('Enter')
ok('quick fill again: 4.2 + Enter fills 10:30 and moves on', stored(YEST, 21) === '4.2' && JSON.stringify(runs()) === '["11:00"]', `stored=${stored(YEST, 21)} run=${runs()}`)
// unknown category
await press('9'); await press('.'); await press('9')
ok('an unknown number says so', qf().includes('no category') && qf().includes('9.9'))
await press('Enter')
ok('Enter on an unknown number fills nothing and keeps what you typed', stored(YEST, 22) === '' && typedText() === '9.9')
await press('Backspace')
ok('Backspace edits what you typed', typedText() === '9.')
await press('Escape')
ok('Esc clears it', typedText() === '' && qf().includes('type a number'))
// keys must not be stolen
const input = document.createElement('input'); document.body.appendChild(input)
await press('8', {}, input)
ok('typing inside a text box is left alone', typedText() === '')
await press('8', { ctrlKey: true })
ok('Ctrl/⌘ combinations are ignored (browser shortcuts keep working)', typedText() === '')
input.remove()
await click(btn('×3'))
await press('8'); await press('.'); await press('2'); await press('Enter')
ok('typed fill respects ×3 (three slots at once)', [22, 23, 24].every(i => stored(YEST, i) === '8.2'), [22, 23, 24].map(i => stored(YEST, i)).join(','))

// floating thumb buttons
const fab = host.querySelector('.fab-nav')
const fb = label => fab.querySelector(`button[aria-label^="${label}"]`)
ok('floating ‹ › group exists, with the fill point time between the arrows', !!fab && !!fb('Move the fill point back') && !!fb('Move the fill point forward') && /\d\d:\d\d/.test(fab.querySelector('.fab-time').textContent), fab.querySelector('.fab-time').textContent)
const t0 = fab.querySelector('.fab-time').textContent
await click(fb('Move the fill point back'))
ok('tapping the floating ‹ moves the fill point back (time label changes)', fab.querySelector('.fab-time').textContent !== t0, `${t0} → ${fab.querySelector('.fab-time').textContent}`)
ok('the floating group is just the two arrows and the time (no ⤓ / down button)', fab.querySelectorAll('button').length === 2 && !fab.querySelector('.fab-auto') && !fab.textContent.includes('⤓'), `buttons=${fab.querySelectorAll('button').length}`)
ok('…even after moving the fill point yourself', fab.querySelectorAll('button').length === 2)

// stylesheet: which controls show where
ok('floating arrows are hidden by default (desktop)', /\.blitz \.fab-nav \{ display:none; \}/.test(css))
const media = css.slice(css.indexOf('@media (max-width: 700px), (pointer: coarse) {', css.indexOf('.blitz .fab-nav { display:none; }')))
ok('on phones/touch: floating arrows are position:fixed at the bottom right', /\.blitz \.fab-nav \{[^}]*display:flex[^}]*position:fixed[^}]*right:12px[^}]*bottom:calc\(env\(safe-area-inset-bottom/.test(media))
ok('on phones/touch: buttons are big (56px) and the small top arrows are hidden', /\.blitz \.fab-nav button \{ width:56px; height:56px/.test(media) && /\.blitz \.ds-nav, \.blitz \.ds-auto \{ display:none; \}/.test(media))
ok('on phones/touch: room is left at the bottom so nothing is covered', /\.blitz \{ padding-bottom:190px; \}/.test(media))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
