import { w, errors } from './setup.js'
import { allCss } from './css.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import fs from 'node:fs'
import App from '../src/App.jsx'
const css = allCss()
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
async function session(name, width, fn) {
  w.localStorage.clear()
  globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width } }]) } disconnect() {} }
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
  await act(async () => { btn('▤ Year').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
  console.log('--', name)
  try { await fn(host) } catch (e) { ok(name + ' crashed', false, e.stack.split('\n').slice(0, 3).join(' | ')) }
  await act(async () => root.unmount()); host.remove()
}
const setVal = async (el, v) => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); await act(async () => { el.dispatchEvent(new w.Event('input', { bubbles: true })) }) }
const refl = () => JSON.parse(w.localStorage.getItem('tt:reflections') || '{}')

await session('PHONE (360px)', 360, async host => {
  ok('month reflection boxes are shown (12)', host.querySelectorAll('.mo-note').length === 12, `n=${host.querySelectorAll('.mo-note').length}`)
  ok('week note boxes are shown (52–54)', host.querySelectorAll('.wk-note').length >= 52 && host.querySelectorAll('.wk-note').length <= 54, `n=${host.querySelectorAll('.wk-note').length}`)
  ok('they sit inside the sideways-scrolling container, next to the heatmap', !!host.querySelector('.year-scroll .year-body .year-canvas') && !!host.querySelector('.year-scroll .year-body .year-lanes'))
  ok('a hint tells you to scroll sideways', /scroll sideways/.test(host.querySelector('.year-scroll-hint')?.textContent || ''))
  ok('the old "Month reflections" list is gone', ![...host.querySelectorAll('summary')].some(s => s.textContent.includes('Month reflections')))
  const first = host.querySelector('.wk-note')
  await setVal(first, 'busy week')
  ok('typing in a week note saves it', Object.entries(refl()).some(([k, v]) => k.startsWith('w:') && v === 'busy week'), JSON.stringify(refl()))
  await setVal(host.querySelectorAll('.mo-note')[2], 'March was good')
  ok('typing in a month reflection saves it', refl()[`m:${new Date().getFullYear()}-03`] === 'March was good')
  ok('the year reflection box is still there', [...host.querySelectorAll('summary')].some(s => s.textContent.includes('Year reflection')))
})
await session('DESKTOP (1500px)', 1500, async host => {
  ok('notes shown, no sideways hint needed', host.querySelectorAll('.mo-note').length === 12 && !host.querySelector('.year-scroll-hint'))
})
ok('stylesheet: the container scrolls sideways', /\.year-scroll \{ overflow-x:auto;/.test(css) && /\.year-scroll \.year-body \{ width:max-content; min-width:100%; \}/.test(css))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
