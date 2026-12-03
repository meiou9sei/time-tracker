import { w, errors } from './setup.js'
import { allCss } from './css.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import fs from 'node:fs'
import App from '../src/App.jsx'
const css = allCss()
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st)
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: 360 } }]) } disconnect() {} }
w.localStorage.clear()
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const click = async el => { await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
await click([...host.querySelectorAll('button')].find(b => b.textContent.trim() === '⚡ Backfill'))
host.querySelector('details.pending-wrap').open = true
const cell = host.querySelector('.ds-c.run'), chip = host.querySelector('button.pend.run')
const cs = el => w.getComputedStyle(el)
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
ok('the "filling next" cell exists and is also an unfilled (dashed-class) cell', !!cell && cell.classList.contains('pend'))
ok('its background is NOT the solid accent color any more (it keeps the normal empty-cell color)', cs(cell).backgroundColor !== 'rgb(124, 156, 255)' && cs(cell).backgroundColor === 'rgb(42, 42, 50)', `background="${cs(cell).background}" bg-color="${cs(cell).backgroundColor}"`)
ok('the border highlight rule is present (2px accent outline)', /\.ds-c\.run \{[^}]*outline:2px solid var\(--accent\)/.test(css))
ok('the time chip (button) for the same slot still has the solid highlight', !!chip && cs(chip).backgroundColor === 'rgb(124, 156, 255)', `chip bg="${cs(chip).background}"`)
ok('no un-scoped ".pend.run" rule is left to leak onto other elements', !/^\.pend\.run/m.test(css) && !/^\.pend \{/m.test(css))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
