import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import ErrorBoundary from '../src/components/ErrorBoundary.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const realErr = console.error; console.error = () => {}                   // React logs caught errors; keep the output clean
let boom = true
const Bomb = () => { if (boom) throw new Error('kaboom: something broke'); return <div id="fine">all good</div> }

const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
w.localStorage.clear()
w.localStorage.setItem('tt:day:2026-12-01', JSON.stringify({ slots: Array(48).fill('8.1') })); w.localStorage.setItem('tt:index', JSON.stringify(['2026-12-01']))
await act(async () => { root.render(<ErrorBoundary scope="screen"><Bomb /></ErrorBoundary>) })
ok('a crashing screen shows the error panel instead of a blank page', !!host.querySelector('.crash') && host.textContent.includes('Something went wrong on this screen'))
ok('it says your data is safe and shows the technical details', host.textContent.includes('doesn’t change it') && host.querySelector('.crash-detail').textContent.includes('kaboom'))
const btn = t => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === t)
ok('Try again, Reload and Download a backup are offered', !!btn('Try again') && !!btn('Reload') && !!btn('Download a backup'))
let downloaded = null
const realCreate = document.createElement.bind(document)
w.URL.createObjectURL = blob => { downloaded = blob; return 'blob:x' }; w.URL.revokeObjectURL = () => {}; globalThis.URL = w.URL
await act(async () => { btn('Download a backup').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
const text = downloaded ? await downloaded.text() : ''
ok('the backup is built straight from stored data (works even though the screen is broken)', text.includes('"2026-12-01"') && text.includes('8.1'), text.slice(0, 80))
boom = false
await act(async () => { btn('Try again').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
ok('"Try again" recovers once the problem is gone', !host.querySelector('.crash') && !!host.querySelector('#fine'))
// a different tab key resets the boundary (how App uses it)
boom = true
await act(async () => { root.render(<ErrorBoundary scope="screen" key="a"><Bomb /></ErrorBoundary>) })
ok('crashes again when the problem returns', !!host.querySelector('.crash'))
boom = false
await act(async () => { root.render(<ErrorBoundary scope="screen" key="b"><Bomb /></ErrorBoundary>) })
ok('switching tab (a new key) clears the error panel', !host.querySelector('.crash') && !!host.querySelector('#fine'))
const src = (await import('node:fs')).readFileSync((await import('node:path')).join(process.cwd(), 'src', 'App.jsx'), 'utf8')
ok('App wraps every tab in a boundary keyed by the tab', /<ErrorBoundary key=\{tab\} scope="screen">/.test(src))
console.error = realErr
w.close(); process.exit(fails ? 1 : 0)
