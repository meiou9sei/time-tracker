import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const wait = ms => act(async () => { await new Promise(r => setTimeout(r, ms)) })
async function open() {
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  for (let i = 0; i < 40 && !host.querySelector('.signin-warn'); i++) await wait(100)      // sign-in state loads in the background
  return { host, root, warn: () => host.querySelector('.signin-warn'), btn: t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t), done: async () => { await act(async () => root.unmount()); host.remove() } }
}
const click = async el => act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })

w.localStorage.clear()
let a = await open()
ok('not signed in: an obvious warning is at the very top of the page', !!a.warn() && a.host.querySelector('.app').firstElementChild === a.warn() && /not signed in/i.test(a.warn().textContent) && /not syncing/i.test(a.warn().textContent), a.host.querySelector('.app')?.firstElementChild?.className)
await click(a.warn().querySelector('button.x'))
ok('the ✕ hides it', !a.warn())
await click(a.btn('📈 Trends')); await click(a.btn('▦ Grid'))
ok('…and it stays hidden while you move around', !a.warn())
await a.done()
a = await open()
ok('next time the app opens (still not signed in) it is back', !!a.warn())
await click(a.warn().querySelector('button.go'))
ok('"Sign in" takes you to Settings → Data & history (where Cloud sync is)', [...a.host.querySelectorAll('.subtabs button')].find(b => b.classList.contains('on'))?.textContent === 'Data & history' && /Cloud sync/.test(a.host.textContent))
await click(a.btn('General'))
const cb = [...a.host.querySelectorAll('label.check')].find(l => /warning at the top when I'm not signed in/.test(l.textContent))?.querySelector('input')
ok('Settings → General has a switch for the reminder, on by default', cb?.checked === true)
await act(async () => { cb.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
ok('switching it off hides the warning right away and saves the choice', !a.warn() && w.localStorage.getItem('tt:signinWarn') === 'off')
await a.done()
a = await open2()
async function open2() {
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  await wait(1500)
  return { host, warn: () => host.querySelector('.signin-warn'), done: async () => { await act(async () => root.unmount()); host.remove() } }
}
ok('with the switch off, a fresh start shows no warning', !a.warn())
await a.done()
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
