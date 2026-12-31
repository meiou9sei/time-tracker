import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { DEFAULT_GOALS, cleanGoals } from '../src/utils/goals.js'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }

// what the first version of the Goals tab saved (counts, numbers, habits, checklists): it must not crash the new page
const old = [
  { id: 'lessons', kind: 'count', name: 'Lessons', unit: 'lessons', start: '245', current: '246', target: '700', from: '2027-01-04', due: '2027-07-15' },
  { id: 'weight1', kind: 'number', name: 'Weight', fieldId: 'weight', start: '155', target: '150' },
  { id: 'german', kind: 'time', name: 'German', filter: 'c:3.1', perWeek: '4' },
  { id: 'tiktok', kind: 'habit', name: 'Posting', fieldId: '', perWeek: '7' },
  { id: 'trips', kind: 'check', name: 'Trips', due: '', items: [{ text: 'India', done: true }, { text: 'LA', done: false }] },
]
const c = cleanGoals(old)
ok('old counts/numbers/time/habits are dropped; an old checklist is kept with its ticks', c.length === 1 && c[0].id === 'trips' && c[0].items[0].done === true && c[0].items.length === 2, JSON.stringify(c))
ok('nothing usable (or junk) falls back to an empty list', cleanGoals([old[0]]).length === DEFAULT_GOALS.length && cleanGoals(null).length === DEFAULT_GOALS.length && cleanGoals('x').length === DEFAULT_GOALS.length && cleanGoals([null, 5, {}]).length === DEFAULT_GOALS.length)
ok('an empty list you made on purpose stays empty', cleanGoals([]).length === 0)
ok('items are tidied (text always a string, done always a boolean)', JSON.stringify(cleanGoals([{ id: 'a', name: 'A', items: [{ text: 5, done: 1 }, null, { done: true }] }])[0].items) === JSON.stringify([{ text: '5', done: true }]))

w.localStorage.clear()
w.localStorage.setItem('tt:goals', JSON.stringify(old))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
await act(async () => { [...host.querySelectorAll('button')].find(x => x.textContent.trim() === '🎯 Goals').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
ok('the Goals page opens with data saved by the old version (no "Something went wrong")', !host.querySelector('.crash') && !!host.querySelector('.goals') && !!host.querySelector('.goal[data-goal="trips"]'), host.querySelector('.crash')?.textContent.slice(0, 80))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
