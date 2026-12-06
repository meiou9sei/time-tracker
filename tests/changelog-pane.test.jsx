import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { readFileSync } from 'node:fs'
import { parseChangelog } from '../scripts/changelog-parse.mjs'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const root0 = process.cwd()
const rel = JSON.parse(readFileSync(root0 + '/src/release.json', 'utf8'))
const stored = JSON.parse(readFileSync(root0 + '/src/changelog.json', 'utf8'))
const fresh = parseChangelog(readFileSync(root0 + '/CHANGELOG.md', 'utf8'))
ok('src/changelog.json is up to date with CHANGELOG.md (run `node scripts/build-changelog.mjs` after editing it)', JSON.stringify(stored) === JSON.stringify(fresh))
ok('it lists every release, newest first, ending at the current one', stored.length === rel.minor + 1 && stored[0].version === `${rel.major}.${rel.minor}` && stored.at(-1).version === '1.0' && stored.every((r, i) => !i || r.minor === stored[i - 1].minor - 1))
ok('releases have the kind split off each line (Added / Fixed / Changed)', stored.some(r => r.items.some(i => i.kind === 'Added')) && stored.some(r => r.items.some(i => i.kind === 'Fixed')) && stored.every(r => r.items.every(i => !/^(Added|Fixed|Changed):/.test(i.text))))

const sample = parseChangelog('## Unreleased\n\n- Added: not shipped\n\n## Packed 2026-12-04 12:30 — Sunrise 2.0\n\nSubject: S\n- Fixed: a **bold** `code`\n\n## Packed 2026-11-30 (email sign-in) — Dawn 1.1\n\n- Added: x\n')
ok('the parser skips Unreleased, reads subject, kinds and labels', sample.length === 2 && sample[0].version === '2.0' && sample[0].name === 'Sunrise' && sample[0].subject === 'S' && sample[0].items[0].kind === 'Fixed' && sample[1].label === 'email sign-in' && sample[1].date === '2026-11-30')

w.localStorage.clear()
const host = document.createElement('div'); document.body.appendChild(host)
const rt = createRoot(host)
await act(async () => rt.render(<App />))
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
ok('the tab is called Settings now (no "Setup" anywhere)', !!btn('⚙ Settings') && !btn('⚙ Setup'))
await click(btn('⚙ Settings'))
const withoutLog = (() => { const c = host.cloneNode(true); c.querySelectorAll('.rel').forEach(e => e.remove()); return c.textContent })()     // changelog entries may mention the old name
ok('Settings has no leftover "Setup" wording (outside the changelog entries that describe the rename)', !/\bSetup\b/.test(withoutLog))
await click(btn('Changelog'))
const items = [...host.querySelectorAll('.settings details.rel')]
ok('the Changelog pane lists a card per release', items.length === stored.length, items.length)
ok('the newest is first, open, and marked as this version', new RegExp(`${rel.name} ${rel.major}\\.${rel.minor}`).test(items[0].querySelector('summary').textContent) && items[0].open && /this version/.test(items[0].textContent) && items.slice(1).every(d => !d.open))
ok('older releases are in there too (Dawn 1.0)', items.some(d => /Dawn 1\.0\b/.test(d.querySelector('summary').textContent)))
ok('bold and code in lines are rendered, not shown as ** or `', !/\*\*|`/.test(host.querySelector('.settings').textContent))
await click(btn('General'))
ok('General → About names the release', /Dawn 1\.\d+/.test([...host.querySelectorAll('.release-line')].map(e => e.textContent).join()))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => rt.unmount()); w.close(); process.exit(fails ? 1 : 0)
