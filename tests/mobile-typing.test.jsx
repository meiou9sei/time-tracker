import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const wait = ms => act(async () => { await new Promise(r => setTimeout(r, ms)) })
w.localStorage.clear()
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
await act(async () => { [...host.querySelectorAll('button')].find(x => x.textContent.trim() === '▦ Grid').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
const box = host.querySelector('.grid-scroll')
const cell = (r, c) => host.querySelectorAll('tbody tr')[r].querySelector(`td[data-c="${c}"]`)
const ptr = el => act(async () => { const e = new w.Event('pointerdown', { bubbles: true, cancelable: true }); Object.assign(e, { pointerType: 'mouse', button: 0, shiftKey: false }); el.dispatchEvent(e) })
const key = (k, extra = {}, target = box) => act(async () => { target.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })) })
const type = async (el, v) => act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new w.Event('input', { bubbles: true })) })
const ddInput = () => host.querySelector('.dd input')
const where = () => host.querySelector('td.active')?.dataset.c

// a phone's on-screen keyboard: the visible area is 400px tall of an 800px window
let listeners = []
const vv = { height: 400, offsetTop: 0, addEventListener: (t, f) => listeners.push(f), removeEventListener: (t, f) => (listeners = listeners.filter(x => x !== f)) }
Object.defineProperty(w, 'visualViewport', { value: vv, configurable: true })
Object.defineProperty(w, 'innerHeight', { value: 800, configurable: true })

await ptr(cell(3, 12)); await key('8')
ok('the category box asks the phone for a "Done" key', ddInput().getAttribute('enterkeyhint') === 'done')
const sheet = host.querySelector('.dd')
ok('the sheet is lifted above the keyboard (800 − 400 = 400px), and capped to the visible area', sheet.style.getPropertyValue('--kb') === '400px' && sheet.style.getPropertyValue('--vvh') === '400px', sheet.getAttribute('style'))
await act(async () => { vv.height = 300; listeners.forEach(f => f()) })
ok('…and follows the keyboard when it changes size', host.querySelector('.dd').style.getPropertyValue('--kb') === '500px')

// "Done" = the box loses focus with exactly "8.1" typed
await type(ddInput(), '8.1')
await act(async () => { ddInput().focus(); ddInput().blur() })
ok('right after Done nothing has happened yet (a tap on a row would win)', !!host.querySelector('.dd'))
await wait(250)
ok('…then the typed category is filled in and the sheet closes', !host.querySelector('.dd') && cell(3, 12).textContent.includes('8.1'), cell(3, 12).textContent)
ok('…and the cursor moves on to the next cell like Enter does', where() === '13', where())

// typed text that isn't a whole category is left alone
await key('8'); await type(ddInput(), '8')
await act(async () => { ddInput().focus(); ddInput().blur() })
await wait(250)
ok('Done with only "8" typed (not a category by itself) does not guess: the list stays open', !!host.querySelector('.dd'))
// tapping a row right after the blur wins over the guess
await type(ddInput(), '8.1')
await act(async () => { ddInput().focus(); ddInput().blur() })
const rows = [...host.querySelectorAll('.dd-item')]
ok('there are rows to tap', rows.length > 0)
await act(async () => { rows[0].dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
await wait(250)
ok('tapping a row fills it once (no second pick from the blur)', !host.querySelector('.dd') && where() === '14', where())
// the 123/ABC switch blurs and refocuses: must not pick
await key('8'); await type(ddInput(), '8.1')
const kbBtn = host.querySelector('.dd-kb')
if (kbBtn) { await act(async () => { ddInput().focus(); ddInput().blur(); ddInput().focus() }); await wait(250); ok('switching keyboards (blur then refocus) does not pick', !!host.querySelector('.dd')) }
await key('Escape', {}, ddInput())
ok('Esc still closes without filling', !host.querySelector('.dd'))
// the cell you're typing in must not end up behind the keyboard: the page scrolls it into the free area above the sheet
w.matchMedia = q => ({ matches: /max-width: 700px/.test(q), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
let scrolled = null; w.scrollBy = (x, y) => { scrolled = y }
vv.height = 400
const real = w.HTMLElement.prototype.getBoundingClientRect
w.HTMLElement.prototype.getBoundingClientRect = function () {
  if (this.matches?.('td[data-c]')) return { top: 700, bottom: 734, left: 0, right: 40, width: 40, height: 34 }     // far down the screen: under the keyboard
  if (this.matches?.('.dd')) return { top: 420, bottom: 800, left: 0, right: 400, width: 400, height: 380 }
  return real.call(this)
}
await ptr(cell(5, 20)); await key('8')
await wait(450)
ok('the page scrolls up so the cell (700px down) clears the sheet (top at 420px)', scrolled !== null && scrolled > 200, scrolled)
await key('Escape', {}, ddInput())
scrolled = null
w.HTMLElement.prototype.getBoundingClientRect = function () { if (this.matches?.('td[data-c]')) return { top: 200, bottom: 234, left: 0, right: 40, width: 40, height: 34 }; if (this.matches?.('.dd')) return { top: 420, bottom: 800, left: 0, right: 400, width: 400, height: 380 }; return real.call(this) }
await ptr(cell(5, 20)); await key('8'); await wait(450)
ok('a cell that is already in view is left where it is', scrolled === null, scrolled)
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
