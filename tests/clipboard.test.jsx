import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return local(d) }
const D1 = day(1), D2 = day(2)
const mk = (date, o) => w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: Array(48).fill(''), ...o }))
w.localStorage.clear()
const s1 = Array(48).fill(''); s1[10] = '8.1'; s1[11] = '1.1'
mk(D1, { slots: s1 }); w.localStorage.setItem('tt:index', JSON.stringify([D1]))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const sleep = ms => act(async () => { await new Promise(r => setTimeout(r, ms)) })
const td = (date, col) => [...host.querySelectorAll('tbody tr')].find(r => r.firstChild.textContent === date.slice(5))?.querySelector(`td[data-c="${col}"]`)
const slots = date => JSON.parse(w.localStorage.getItem('tt:day:' + date) || '{"slots":[]}').slots
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
await act(async () => { root.render(<App />) })
await click(btn('▦ Grid'))
ok('toolbar button now reads "Set" (not "Set…")', !!btn('Set') && !btn('Set…'))
const box = host.querySelector('.grid-scroll'), ta = host.querySelector('textarea.clip-box')
ok('hidden clipboard box exists and is outside the grid container', !!ta && !box.contains(ta))
const ptr = el => act(async () => { const e = new w.Event('pointerdown', { bubbles: true, cancelable: true }); Object.assign(e, { pointerType: 'mouse', button: 0, clientX: 0, clientY: 0, shiftKey: false }); el.dispatchEvent(e) })
const keySync = (k, extra = {}) => { const e = new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }); box.dispatchEvent(e); globalThis.__prevented = e.defaultPrevented }
const key = (k, extra = {}) => act(async () => { const e = new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }); box.dispatchEvent(e); globalThis.__prevented = e.defaultPrevented })

// --- Ctrl+C: focus moves to the hidden box, holding the selection, and the keystroke is NOT cancelled
await ptr(td(D1, 10)); await act(async () => { const e = new w.Event('pointerdown', { bubbles: true }); Object.assign(e, { pointerType: 'mouse', button: 0, shiftKey: false }); })
await key('ArrowRight', { shiftKey: true })                      // select 8.1 + 1.1
keySync('c', { ctrlKey: true })
ok('Ctrl+C: hidden box takes focus holding the TSV', document.activeElement === ta && ta.value === '8.1\t1.1', JSON.stringify(ta.value))
ok('Ctrl+C: selection inside the box covers all text (so the browser copies it)', ta.selectionStart === 0 && ta.selectionEnd === ta.value.length)
ok('Ctrl+C: keystroke not cancelled (the native copy must still run)', globalThis.__prevented === false)
await sleep(30)
ok('…then focus returns to the grid and the box is emptied', document.activeElement === box && ta.value === '')

// --- Ctrl+V: box takes focus empty; a paste event on it fills the cells
await ptr(td(D2, 20))
keySync('v', { ctrlKey: true })
ok('Ctrl+V: hidden box takes focus, empty, keystroke not cancelled', document.activeElement === ta && ta.value === '' && globalThis.__prevented === false)
await act(async () => { const e = new w.Event('paste', { bubbles: true, cancelable: true }); e.clipboardData = { getData: () => '8.2\t1.2' }; ta.dispatchEvent(e) })
await sleep(30)
ok('paste event on the box writes the cells', slots(D2)[20] === '8.2' && slots(D2)[21] === '1.2', JSON.stringify(slots(D2).slice(20, 22)))
ok('…and focus is back on the grid', document.activeElement === box)

// --- Ctrl+X: copies then clears
await ptr(td(D1, 10)); await key('ArrowRight', { shiftKey: true })
await key('x', { ctrlKey: true }); await sleep(30)
ok('Ctrl+X clears the cells after copying', slots(D1)[10] === '' && slots(D1)[11] === '', JSON.stringify(slots(D1).slice(10, 12)))
// --- ⌘ (Mac) works too, and Ctrl+Z still undoes the cut
await key('z', { ctrlKey: true })
ok('Ctrl+Z undoes the cut', slots(D1)[10] === '8.1' && slots(D1)[11] === '1.1')
await ptr(td(D2, 30)); keySync('c', { metaKey: true })
ok('⌘C (Mac) also hands off', document.activeElement === ta)
await sleep(30)
// --- paste with nothing arriving must not strand focus
await key("v", { ctrlKey: true }); await sleep(800)
ok('if no paste event arrives, focus returns to the grid', document.activeElement === box)
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
