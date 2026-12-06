import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return local(d) }
const TODAY = day(0), Y1 = day(1), Y2 = day(2)
const mk = (date, o) => w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: Array(48).fill(''), ...o }))
w.localStorage.clear()
mk(Y1, { gym: 'y', flipper: 'y', notes: 'did a thing' }); mk(Y2, { gym: 'm', flipper: 'n' })
w.localStorage.setItem('tt:index', JSON.stringify([Y2, Y1].sort()))
w.localStorage.setItem('tt:fields', JSON.stringify([
  { id: 'gym', name: 'Gym', type: 'yesno' },
  { id: 'flipper', name: 'Wasted time', type: 'yesno', flip: true },
  { id: 'notes', name: 'Notes', type: 'text' },
]))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const row = date => [...host.querySelectorAll('tbody tr')].find(r => r.firstChild.textContent === date.slice(5))
const td = (date, col) => row(date)?.querySelector(`td[data-c="${col}"]`)
const GYM = 48, FLIP = 49, NOTES = 50
let fails = 0
const ok = (n, c, extra = '') => { console.log(c ? 'OK  ' : 'FAIL', n, extra); if (!c) fails++ }
const cls = el => el?.className.replace(/\bcell\b|\bfld\b|\bnow\b|\bactive\b/g, '').trim().replace(/\s+/g, ' ')

await act(async () => { root.render(<App />) })
await click(btn('▦ Grid'))
ok('yes cell', td(Y1, GYM).textContent === '✓' && /\byes\b/.test(td(Y1, GYM).className), cls(td(Y1, GYM)))
ok('neutral cell is purple class with – glyph', td(Y2, GYM).textContent === '–' && /\bneu\b/.test(td(Y2, GYM).className), cls(td(Y2, GYM)))
ok('flipped field marks its cells "flip" (yes=red, no=green)', /\bflip\b/.test(td(Y1, FLIP).className) && /\bflip\b/.test(td(Y2, FLIP).className) && !/\bflip\b/.test(td(Y1, GYM).className))
ok('text field not colored while the option is off', td(Y1, NOTES).style.background === '' && td(Y2, NOTES).style.background === '')

// select today's gym cell and use the keyboard
const box = host.querySelector('.grid-scroll')
const ptr = (el, type) => { const e = new w.Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { pointerType: 'mouse', button: 0, clientX: 0, clientY: 0, shiftKey: false }); return act(async () => { el.dispatchEvent(e) }) }
const key = async (k, extra = {}) => act(async () => { box.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })) })
const stored = (date, f) => JSON.parse(w.localStorage.getItem('tt:day:' + date) || '{}')[f]
await ptr(td(Y1, GYM), 'pointerdown'); await ptr(td(Y1, GYM), 'pointerup')
await key('m'); ok('pressing M sets neutral', stored(Y1, 'gym') === 'm', `stored: ${stored(Y1, 'gym')}`)
await ptr(td(Y1, GYM), 'pointerdown'); await key('2'); ok('pressing 2 also sets neutral', stored(Y1, 'gym') === 'm')
await ptr(td(Y1, GYM), 'pointerdown'); await key('y'); ok('Y still sets yes', stored(Y1, 'gym') === 'y')
await ptr(td(Y1, GYM), 'pointerdown'); await key('Enter'); ok('Enter cycles yes → no', stored(Y1, 'gym') === 'n')
await ptr(td(Y1, GYM), 'pointerdown'); await key('Enter'); ok('…→ neutral', stored(Y1, 'gym') === 'm')
await ptr(td(Y1, GYM), 'pointerdown'); await key('Enter'); ok('…→ blank', (stored(Y1, 'gym') ?? '') === '')

// Settings toggles
await click(btn('⚙ Settings')); await click(btn('Day fields'))
const frow = name => [...host.querySelectorAll('.field-edit')].find(r => r.querySelector('input[aria-label="field name"]').value === name)
const chk = (name, label) => [...frow(name).querySelectorAll('label.check')].find(l => l.textContent.includes(label)).querySelector('input')
const fieldCfg = id => JSON.parse(w.localStorage.getItem('tt:fields')).find(f => f.id === id)
ok('Yes/No row shows both options + preview', !!chk('Gym', 'Neutral option') && !!chk('Gym', 'Flip colors') && frow('Gym').querySelectorAll('.yn-preview i').length === 3)
await click(chk('Gym', 'Neutral option'))
ok('turning neutral off is saved and preview drops purple', fieldCfg('gym').neutral === false && frow('Gym').querySelectorAll('.yn-preview i').length === 2)
await click(chk('Gym', 'Flip colors'))
ok('flip is saved', fieldCfg('gym').flip === true)
ok('Text row shows the green/red option', !!chk('Notes', 'Green box'))
await click(chk('Notes', 'Green box'))
ok('text coloring saved', fieldCfg('notes').fillColor === true)
await click(btn('▦ Grid'))
const green = '#1f9d55', red = '#c0392b'
const bg = el => el.style.background
ok('text with content → green', /rgb\(31, 157, 85\)/.test(bg(td(Y1, NOTES))), bg(td(Y1, NOTES)))
ok('empty past day is NOT red (the new default start date is today)', !/rgb\(192, 57, 43\)/.test(bg(td(Y2, NOTES))), JSON.stringify(bg(td(Y2, NOTES))))
ok('empty today → red', /rgb\(192, 57, 43\)/.test(bg(td(TODAY, NOTES))))
ok('Gym now flipped (class flip) and no longer cycles through neutral', /\bflip\b/.test(td(Y1, GYM).className))
// Backfill form
await click(btn('⚡ Backfill'))
const det = host.querySelector('details.day-details'); det.open = true
const names = [...host.querySelectorAll('.yn-row')].map(r => [...r.querySelectorAll('button')].map(b => b.textContent.trim()).join('|'))
ok('Backfill form: Gym (neutral off) has 2 buttons, "Wasted time" has 3', names[0] === '✓ Yes|✗ No' && names[1] === '✓ Yes|✗ No|– Neutral', names.join('  //  '))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
