import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { FIXTURE_GOALS } from './goalsFixture.js'
import { DEFAULT_GOALS, START_COLUMNS, cleanGoals, daysBetween } from '../src/utils/goals.js'
import { sampleData, SAMPLE_AS_OF } from '../src/utils/goalsSample.js'
import { planMeta } from '../src/utils/syncCore.js'
import { exportJSON, importJSON } from '../src/utils/storage.js'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }

ok('a new app starts with NO pre-filled goals (nothing personal ships in the app)', DEFAULT_GOALS.length === 0)
ok('cleaning keeps a target and drops a broken one', (() => { const c = cleanGoals([{ id: 't', kind: 'target', name: 'T', field: 'f', start: '2027-01-01', end: '2027-02-01', target: '5' }, { kind: 'target', name: 'no id' }]); return c.length === 1 && c[0].target === 5 })())
ok('cleaning keeps the archived date', cleanGoals([{ id: 'a', name: 'A', archived: '2027-12-31', items: [{ text: 'x', done: true }] }])[0].archived === '2027-12-31')
ok('the B2 exam countdown is 103 days from Jan 24', daysBetween(SAMPLE_AS_OF, '2027-05-07') === 103)
ok('goals are a sync section: new goals upload, newer cloud goals are adopted', planMeta({ goals: FIXTURE_GOALS }, {}, {}).upload.includes('goals') && planMeta({ goals: [] }, { goals: 1 }, { goals: [{ id: 'x' }], goals_u: 5 }).adopt.goals?.u === 5)
ok('goals are in a backup file and come back from it', importJSON(exportJSON([], {}, '', [], {}, [{ id: 'x' }])).goals?.[0].id === 'x' && !('goals' in JSON.parse(exportJSON([], {}, '', [], {}))))
const S = sampleData()
ok('the sample has Goals-page columns of every kind and a month of pretend days', S.fields.some(f => f.type === 'yesno' && f.where === 'goals') && S.fields.some(f => f.type === 'number' && f.where === 'goals') && Object.keys(S.days).length === 21)

w.localStorage.clear()
w.localStorage.setItem('tt:goals', JSON.stringify(FIXTURE_GOALS))
globalThis.confirm = w.confirm = () => true
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const type = async (el, v) => act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new w.Event('input', { bubbles: true })) })
const card = id => host.querySelector(`.goal[data-goal="${id}"]`)
const saved = () => JSON.parse(w.localStorage.getItem('tt:goals') || 'null')
const savedFields = () => JSON.parse(w.localStorage.getItem('tt:fields') || '[]')
const savedDay = d => JSON.parse(w.localStorage.getItem('tt:day:' + d) || '{}')
const answers = []; globalThis.prompt = w.prompt = () => answers.shift() ?? null
try {
  await click(btn('🎯 Goals'))
  ok('there is a Goals tab with your checklists on it (no crash on an empty app)', !!host.querySelector('.goals') && FIXTURE_GOALS.every(g => card(g.id)) && !host.querySelector('.crash'))
  ok('with no columns yet it explains them, and offers to add your starting columns', /No columns yet/.test(host.textContent) && !!btn('Add some starter columns') && !host.querySelector('.gt table'))
  await click(card('trips-big').querySelector('input[type="checkbox"]'))
  ok('ticking a checklist item saves it, and the count updates (1/3)', saved().find(g => g.id === 'trips-big').items[0].done === true && /1\/3/.test(card('trips-big').textContent))
  ok('…and marks goals as changed so they sync', Object.keys(JSON.parse(w.localStorage.getItem('tt:metaU') || '{}')).includes('goals'))
  ok('a checklist with a date shows the countdown (the exam)', /days away/.test(card('b2').textContent) || /passed/.test(card('b2').textContent))
  await click(card('misc').querySelector('.g-edit'))
  ok('✎ opens the editor for a checklist', !!host.querySelector('.g-editor'))
  const ta = host.querySelector('.g-editor textarea')
  await type(ta, 'Make a budget\nBuy a plant')
  ok('editing the items keeps what you already ticked and adds new ones', saved().find(g => g.id === 'misc').items.map(i => i.text).join('|') === 'Make a budget|Buy a plant')
  await click(host.querySelector('.g-editor-btns .danger'))
  ok('Delete removes the checklist', !saved().some(g => g.id === 'misc') && !card('misc'))
  // archiving
  await click(card('trips-small').querySelector('.g-edit'))
  await click(btn('Archive'))
  ok('Archive hides a checklist from the list and files it under "Archived (1)" with the date', !card('trips-small') && saved().find(g => g.id === 'trips-small').archived === (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })() && /Archived \(1\)/.test(host.querySelector('.g-archived summary').textContent) && /archived /.test(host.querySelector('[data-archived="trips-small"]').textContent) && /Small trips/.test(host.querySelector('[data-archived="trips-small"]').textContent))
  await click(host.querySelector('[data-archived="trips-small"] button'))
  ok('Restore puts it back in the list, and the Archived section disappears', !!card('trips-small') && !saved().find(g => g.id === 'trips-small').archived && !host.querySelector('.g-archived'))
  await click(card('trips-small').querySelector('.g-edit')); await click(btn('Archive'))
  await click(btn('＋ Add a checklist'))
  ok('adding a checklist creates it and opens its editor', saved().length === FIXTURE_GOALS.length && !!host.querySelector('.g-editor'))
  ok('…and an archived checklist is still saved (so it syncs and is in backups)', saved().find(g => g.id === 'trips-small')?.archived)
  await click(host.querySelector('.g-editor-btns button'))

  // the day-by-day table
  await click(btn('Add some starter columns'))
  const cols = savedFields().filter(f => f.where === 'goals')
  ok('"Add some starter columns" makes them as day fields that live on the Goals page', cols.length === START_COLUMNS.length && cols.some(f => f.name === 'Exercised' && f.type === 'yesno') && cols.some(f => f.name === 'Pages read' && f.type === 'number'))
  ok('the table has a row for every day of the month and an angled header per column', host.querySelectorAll('.gt tbody tr').length === new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() && host.querySelectorAll('.gt th.rot').length === cols.length)
  ok('the angled header text is rotated by CSS (and the headers are in the DOM as readable names)', [...host.querySelectorAll('.gt th.rot span')].map(s => s.textContent).includes('Read before bed'))
  const tik = cols.find(f => f.name === 'Exercised'), man = cols.find(f => f.name === 'Pages read')
  const now = new Date(); const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const todayIso = iso(now)
  const rowOf = d => host.querySelectorAll('.gt tbody tr')[+d.slice(8) - 1]
  await click(rowOf(todayIso).querySelector(`button[aria-label="Exercised on ${todayIso}"]`))
  ok('tapping a Yes/No cell fills it (✓), saved in that day under the field', savedDay(todayIso)[tik.id] === 'y' && /✓/.test(rowOf(todayIso).textContent))
  await click(rowOf(todayIso).querySelector(`button[aria-label="Exercised on ${todayIso}"]`))
  ok('…again makes it ✗', savedDay(todayIso)[tik.id] === 'n')
  const inp = rowOf(todayIso).querySelector(`input[aria-label="Pages read on ${todayIso}"]`)
  await type(inp, '3'); await act(async () => { inp.dispatchEvent(new w.FocusEvent('focusout', { bubbles: true })) })
  ok('typing in a number cell saves it when you leave the cell', savedDay(todayIso)[man.id] === '3', JSON.stringify(savedDay(todayIso)))
  ok('the Goals-page fields are NOT columns in the time grid any more', (await (async () => { await click(btn('▦ Grid')); return !host.textContent.includes('Read before bed') && !host.querySelector('.grid-view th[title="Exercised"]') })()))
  await click(btn('🎯 Goals'))
  await click(host.querySelector('.gt th.rot button'))
  ok('tapping a column name selects it and shows Rename / Move back', !!host.querySelector('.gt-actions') && /Move back to the time grid/.test(host.querySelector('.gt-actions').textContent))
  answers.push('Exercised today')
  await click(btn('Rename'))
  ok('Rename works', savedFields().find(f => f.id === tik.id).name === 'Exercised today')
  // moving fields between the time grid and this page, both ways
  const nCols = () => host.querySelectorAll('.gt th.rot').length
  const n0 = nCols()
  await click(btn('Move back to the time grid'))
  ok('Move back puts the field on the time grid (out of this table)', savedFields().find(f => f.id === tik.id).where === undefined && nCols() === n0 - 1)
  const mv = host.querySelector('select[aria-label="Move a field here"]')
  ok('the "move a time-grid field here" list offers grid fields (not Notes)', mv && [...mv.options].some(o => o.textContent === 'Exercised today') && ![...mv.options].some(o => o.textContent === 'Notes'))
  await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(mv), 'value').set.call(mv, tik.id); mv.dispatchEvent(new w.Event('change', { bubbles: true })) })
  ok('…and moving one in works', savedFields().find(f => f.id === tik.id).where === 'goals' && nCols() === n0)
  await click(host.querySelector('.gt th.rot button'))
  // tinting
  await click(host.querySelector('.gt-actions [aria-label="Tint Green"]'))
  ok('a column can be tinted (header and cells)', savedFields().find(f => f.id === tik.id).tint === 'green' && !!host.querySelector('.gt th.rot.tinted') && !!host.querySelector('.gt td.tinted'))
  await click(host.querySelector('.gt-actions [aria-label="No tint"]'))
  ok('…and the tint can be removed', !savedFields().find(f => f.id === tik.id).tint)
  await click(host.querySelector('.g-edit')); await click(host.querySelector('.g-editor [aria-label="Tint Blue"]'))
  ok('a checklist can be tinted, and it is saved', saved()[0].tint === 'blue' && !!host.querySelector('.goal.tinted'))
  await click(btn('Done'))
  // real targets
  const gym = savedFields().find(f => f.where === 'goals' && f.type === 'yesno')
  await click(btn('＋ Add a target'))
  const tEdit = () => host.querySelector('.g-side .g-editor')
  ok('＋ Add a target saves a target and opens its editor', saved().some(g => g.kind === 'target') && !!tEdit())
  await type(tEdit().querySelector('[aria-label="Target start"]'), '2026-12-01'); await type(tEdit().querySelector('[aria-label="Target end"]'), '2027-02-28'); await type(tEdit().querySelector('[aria-label="Target number"]'), '20')
  await click(tEdit().querySelector('[aria-label="Tint Pink"]'))
  const tg = saved().find(g => g.kind === 'target')
  ok('the target keeps its dates, number and tint', tg.start === '2026-12-01' && tg.end === '2027-02-28' && tg.target === 20 && tg.tint === 'pink' && tg.field === gym.id)
  ok('its card shows progress, the date range and pace', /\/20/.test(host.querySelector('[data-target]').textContent) && /→/.test(host.querySelector('[data-target]').textContent) && /pace/.test(host.querySelector('[data-target]').textContent) && !!host.querySelector('.g-target.tinted'), host.querySelector('[data-target]')?.textContent)
  ok('targets do not show up as checklists, and sit beside the table', !host.querySelector('.g-grid [data-target]') && !!host.querySelector('.g-split .g-side [data-target]'))
  await click(btn('Done'))
  await click(host.querySelector('[aria-label^="Edit target"]')); await click(host.querySelector('.g-side .g-editor-btns .danger'))
  ok('a target can be deleted', !saved().some(g => g.kind === 'target'))
  answers.push('Gym'); await click(btn('＋ Yes/No column'))
  ok('＋ Yes/No column adds a new field here', savedFields().some(f => f.name === 'Gym' && f.type === 'yesno' && f.where === 'goals'))

  await click(btn('⚙ Settings')); await click(btn('Day fields'))
  const where = host.querySelector('select[aria-label="where this field lives"]')
  ok('Settings → Day fields has a "where this field lives" switch (Time grid / Goals page)', !!where && [...where.options].map(o => o.textContent).join() === 'Time grid,Goals page')
  ok('Notes can not be moved off the time grid', [...host.querySelectorAll('.field-edit')].find(r => r.querySelector('input').value === 'Notes').querySelector('select[aria-label="where this field lives"]').disabled)

  // the preview
  await click(btn('🎯 Goals'))
  const before = JSON.stringify(saved()) + w.localStorage.getItem('tt:fields')
  await click(btn('👁 Preview with sample data (Jan 24)'))
  ok('the preview says it is a sample, shows January 2027 with pretend ticks, and has no editing controls', /Sample preview/.test(host.textContent) && /January 2027/.test(host.querySelector('.gt-nav').textContent) && host.querySelectorAll('.gt tbody tr').length === 31 && host.querySelectorAll('.gt .gc.yes').length > 20 && !host.querySelector('.g-edit') && !btn('Add some starter columns'), host.querySelector('.gt-nav')?.textContent)
  ok('…the preview shows example Targets with progress bars, pace, and start → end dates', host.querySelectorAll('.g-target').length === 5 && /French minutes/.test(host.querySelector('[data-target="french"]').textContent) && /→/.test(host.querySelector('[data-target="french"]').textContent) && /pace/.test(host.querySelector('[data-target="call"]').textContent), host.querySelector('.g-targets')?.textContent)
  ok('…Jan 24 is highlighted as "today", and later days are dimmed', host.querySelector('.gt tbody tr.now .gt-date').textContent.includes('24') && host.querySelectorAll('.gt tbody tr.later').length === 7)
  ok('…the checklists show pretend progress (Languages 1/4)', /1\/4/.test(card('s-lang').textContent))
  ok('…and your real goals and fields are untouched', JSON.stringify(saved()) + w.localStorage.getItem('tt:fields') === before)
  await click(btn('← Back to my goals'))
  ok('back to your own goals', !/Sample preview/.test(host.textContent))
} catch (e) { ok('goals tab crashed: ' + e.message, false, e.stack.split('\n').slice(0, 3).join(' | ')) }
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
