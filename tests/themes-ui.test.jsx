import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const html = () => document.documentElement.dataset.theme
async function mount() {
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
  const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
  return { host, btn, click, unmount: async () => { await act(async () => root.unmount()); host.remove() } }
}
w.localStorage.clear()
let app = await mount()
await app.click(app.btn('⚙ Settings'))
const cards = () => [...app.host.querySelectorAll('.theme-card')]
ok('Settings → General shows all the fun styles as cards, each previewing itself', cards().length === 11 && cards().every(c => c.querySelector('.tp')?.dataset.theme && c.textContent.trim().length > 3), cards().map(c => c.querySelector('.tp').dataset.theme).join())
ok('names and one-line descriptions are shown', ['Terminal', 'Sunset', 'Ocean', 'Forest', 'Candy', 'Paper', 'Synthwave', 'Blueprint'].every(n => cards().some(c => c.textContent.includes(n))))
ok('with nothing chosen the app follows the device (System → dark here)', html() === 'dark' && !cards().some(c => c.classList.contains('on')))
await app.click(app.host.querySelector('[aria-label="Ocean style"]'))
ok('picking Ocean applies it to the page and remembers it', html() === 'ocean' && w.localStorage.getItem('tt:theme') === 'ocean')
ok('…and marks the card as chosen (and un-marks the basic buttons)', app.host.querySelector('[aria-label="Ocean style"]').getAttribute('aria-pressed') === 'true' && cards().filter(c => c.classList.contains('on')).length === 1 && ![...app.host.querySelectorAll('.btn-row button')].some(b => b.classList.contains('on') && /Dark|Light|System/.test(b.textContent)))
await app.click(app.host.querySelector('[aria-label="Candy style"]'))
ok('switching to another style replaces it', html() === 'candy' && cards().filter(c => c.classList.contains('on')).length === 1)
await app.unmount(); app = await mount()
ok('the choice survives closing and reopening the app', html() === 'candy')
await app.click(app.btn('⚙ Settings'))
await app.click(app.btn('🌙 Dark'))
ok('the plain Dark button still works and clears the fun style', html() === 'dark' && !cards().some(c => c.classList.contains('on')))
await app.click(app.btn('☀ Light')); ok('…and Light', html() === 'light')
await app.click(app.btn('🖥 System')); ok('…and System', html() === 'dark' && w.localStorage.getItem('tt:theme') === 'system')
await app.unmount()
w.localStorage.setItem('tt:theme', 'nonsense')
app = await mount()
ok('an unknown saved style (e.g. from a newer version) falls back to System instead of breaking', html() === 'dark')
await app.unmount()
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
