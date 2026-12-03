// Cloud sync, tested against an in-memory fake of Firestore that several simulated devices share.
// The two problems found in the audit are covered here: concurrent edits to one day, and a device with a slow clock.
import { createSync } from '../src/utils/syncCore.js'
import { applyEdit, maxStamp } from '../src/utils/merge.js'
import { createClock } from '../src/utils/clock.js'

const clone = x => JSON.parse(JSON.stringify(x)), sleep = ms => new Promise(r => setTimeout(r, ms))
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const blank = () => ({ slots: Array(48).fill('') })

function makeCloud() {
  const docs = new Map(), listeners = new Set()
  let chain = Promise.resolve()
  const inOrder = fn => (chain = chain.then(fn))                         // one client's writes are applied in order, like Firestore
  const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o)
  const set = (o, p, v) => { const k = p.split('.'); let a = o; k.slice(0, -1).forEach(x => (a = a[x] ||= {})); a[k.at(-1)] = v }
  const notify = () => listeners.forEach(l => l())
  const api = (opts = {}) => ({
    db: {},
    collection: (_db, ...p) => ({ kind: 'col', path: p.join('/') }),
    doc: (_db, ...p) => ({ kind: 'doc', path: p.join('/') }),
    setDoc: (ref, data, o = {}) => inOrder(async () => {
      await sleep(3)
      if (o.mergeFields) { const cur = docs.get(ref.path) || {}; o.mergeFields.forEach(f => set(cur, f, clone(get(data, f)))); docs.set(ref.path, cur) } else docs.set(ref.path, clone(data))
      notify()
    }),
    deleteDoc: ref => inOrder(async () => { await sleep(3); docs.delete(ref.path); notify() }),
    onSnapshot: (ref, cb) => {
      const emit = fromCache => {
        if (ref.kind === 'col') cb({ metadata: { fromCache }, docs: [...docs].filter(([p]) => p.startsWith(ref.path + '/')).map(([p, d]) => ({ id: p.split('/').pop(), data: () => clone(d) })) })
        else cb({ metadata: { fromCache }, exists: () => docs.has(ref.path), data: () => clone(docs.get(ref.path)) })
      }
      const l = () => emit(false); listeners.add(l)
      if (opts.staleCacheFirst) emit(true)
      setTimeout(() => emit(false), 8)
      return () => listeners.delete(l)
    },
  })
  return { api, docs }
}

// a device: local days + its own clock, wired to sync the way App.jsx wires it
function device(cloud, o = {}) {
  const st = { days: o.days || {}, known: [], u: {}, status: 'off', genres: [], fields: [], reflections: {}, notes: '' }
  const clock = createClock({ now: () => (o.clockOffset ? Date.now() + o.clockOffset : Date.now()) })
  const sync = createSync({
    debounceMs: 15,
    getDays: () => st.days,
    getMeta: () => ({ values: { genres: st.genres, fields: st.fields, reflections: st.reflections, notes: st.notes }, u: st.u }),
    applyRemoteDays: inc => { Object.values(inc).forEach(v => clock.observe(maxStamp(v))); st.days = { ...st.days, ...inc } },
    applyRemoteMeta: adopt => { for (const [s, { value, u }] of Object.entries(adopt)) { st[s] = value; st.u[s] = u } },
    removeLocalDays: ds => { const n = { ...st.days }; ds.forEach(d => delete n[d]); st.days = n },
    getKnown: () => st.known, setKnown: k => (st.known = k),
    observe: ts => clock.observe(ts),
    onStatus: s => (st.status = s),
  }, cloud.api({ staleCacheFirst: o.staleCacheFirst }))
  const edit = (date, col, value) => { st.days = { ...st.days, [date]: applyEdit(st.days[date] || blank(), col, value, clock.next()) }; sync.queueDay(date) }
  return { st, sync, edit, clock }
}
const cloudDay = (cloud, date) => cloud.docs.get(`timetracker/u/months/${date.slice(0, 7)}`)?.days?.[date]
const D = '2026-12-14'

{ // ---- the two audit problems
  const cloud = makeCloud(), A = device(cloud), B = device(cloud)
  A.sync.start('u'); B.sync.start('u'); await sleep(50)
  A.edit(D, 10, '8.1'); B.edit(D, 11, '1.1')                          // same day, different slots, at the same moment
  await sleep(250)
  for (const [n, x] of [['A', A], ['B', B]]) ok(`concurrent edits to different slots of one day: device ${n} has BOTH`, x.st.days[D].slots[10] === '8.1' && x.st.days[D].slots[11] === '1.1', JSON.stringify(x.st.days[D].slots.slice(9, 13)))
  ok('…and so does the cloud', cloudDay(cloud, D).slots[10] === '8.1' && cloudDay(cloud, D).slots[11] === '1.1')
  A.edit(D, 'weight', '163'); B.edit(D, 3, '2.2'); await sleep(250)
  ok('a field edit and a slot edit made together on different devices are both kept', A.st.days[D].weight === '163' && B.st.days[D].weight === '163' && A.st.days[D].slots[3] === '2.2')
  A.edit(D, 5, '6.3'); await sleep(250); A.edit(D, 5, ''); await sleep(250)
  ok('undo/clear after a sync reaches the other device (is not resurrected)', B.st.days[D].slots[5] === '' && cloudDay(cloud, D).slots[5] === '')
  A.edit(D, '#9', 'climbed'); await sleep(250); A.edit(D, '#9', ''); await sleep(250)
  ok('a cell note added and then deleted ends up deleted on the other device', !B.st.days[D]._c?.['9'] && !cloudDay(cloud, D)._c?.['9'])
  A.sync.stop(); B.sync.stop()
}
{ // ---- slow clock: C's wall clock is 10 minutes behind, but it has synced, so its later edit must win
  const cloud = makeCloud(), A = device(cloud), C = device(cloud, { clockOffset: -10 * 60 * 1000 })
  A.sync.start('u'); C.sync.start('u'); await sleep(50)
  A.edit(D, 3, '2.1'); await sleep(250)
  ok('C sees A\'s edit', C.st.days[D].slots[3] === '2.1')
  C.edit(D, 3, '3.1'); await sleep(250)                                   // made after seeing A's, but C's clock reads 10 min earlier
  ok('slow clock: a later edit still wins, because the clock follows what it has seen', A.st.days[D].slots[3] === '3.1' && cloudDay(cloud, D).slots[3] === '3.1', `A=${A.st.days[D].slots[3]} cloud=${cloudDay(cloud, D).slots[3]}`)
  A.sync.stop(); C.sync.stop()
}
{ // ---- same slot edited on both at once: the later stamp wins everywhere
  const cloud = makeCloud(), A = device(cloud), B = device(cloud)
  A.sync.start('u'); B.sync.start('u'); await sleep(50)
  A.edit(D, 7, 'A-first'); await sleep(2); B.edit(D, 7, 'B-second'); await sleep(250)
  ok('same slot edited on two devices at once: they agree on the later edit', A.st.days[D].slots[7] === 'B-second' && B.st.days[D].slots[7] === 'B-second' && cloudDay(cloud, D).slots[7] === 'B-second')
  A.sync.stop(); B.sync.stop()
}
{ // ---- the earlier suite (kept): first upload, second device, live edits, restore, stale cache, sign-out
  const cloud = makeCloud()
  const base = applyEdit(applyEdit(blank(), 3, '8.1', 100), 5, '1.1', 101)
  const A = device(cloud, { days: { '2026-11-26': base, '2026-12-01': applyEdit(blank(), 5, '1.1', 200), '2026-12-02': blank() } })
  A.sync.start('u'); await sleep(150)
  ok('first sign-in uploads local days', cloudDay(cloud, '2026-11-26')?.slots[3] === '8.1' && cloudDay(cloud, '2026-12-01')?.slots[5] === '1.1')
  ok('empty days are not uploaded', cloudDay(cloud, '2026-12-02') === undefined)
  const B = device(cloud); B.sync.start('u'); await sleep(100)
  ok('a second, empty device downloads everything', B.st.days['2026-11-26']?.slots[3] === '8.1')
  A.edit('2026-11-26', 4, '2.1'); await sleep(250)
  ok('a live edit on A reaches B', B.st.days['2026-11-26'].slots[4] === '2.1')
  const restored = { '2027-01-05': applyEdit(blank(), 0, '8.1', 9999) }
  A.st.days = restored; A.sync.replaceCloud(restored); await sleep(300)
  ok('restoring a backup replaces the cloud; the other running device drops the old days and gets the restored one', !B.st.days['2026-11-26'] && !!B.st.days['2027-01-05'] && !cloud.docs.has('timetracker/u/months/2026-11'))
  B.edit('2027-01-06', 1, '2.1'); await sleep(250)
  ok('…and syncing carries on normally afterwards', !!cloudDay(cloud, '2027-01-06') && !!A.st.days['2027-01-06'])
  A.sync.stop(); B.sync.stop()
}
{ const cloud = makeCloud(); cloud.docs.set('timetracker/u/meta/main', { notes: 'x', notes_u: 5 })
  cloud.docs.set('timetracker/u/months/2027-01', { days: { '2027-01-05': applyEdit(blank(), 0, '1.1', 10) } })
  const C = device(cloud, { days: { '2026-06-01': applyEdit(blank(), 2, '4.1', 50) } }); C.sync.start('u'); await sleep(200)
  ok('a device that has never synced keeps its own days and also receives the cloud ones', !!cloudDay(cloud, '2026-06-01') && !!C.st.days['2027-01-05']); C.sync.stop() }
{ const cloud = makeCloud(); cloud.docs.set('timetracker/u/months/2026-11', { days: { '2026-11-26': applyEdit(blank(), 3, 'NEW', 900) } })
  const A = device(cloud, { days: { '2026-11-26': applyEdit(blank(), 3, 'OLD', 500) }, staleCacheFirst: true }); A.sync.start('u'); await sleep(150)
  ok('an older local day does not overwrite newer cloud data (and a stale cache is ignored)', A.st.days['2026-11-26'].slots[3] === 'NEW' && cloudDay(cloud, '2026-11-26').slots[3] === 'NEW'); A.sync.stop() }
{ const cloud = makeCloud(), A = device(cloud); A.sync.start('u'); A.sync.stop(); A.edit('2026-01-01', 1, 'x'); await sleep(100)
  ok('edits after sign-out are not sent', !cloud.docs.has('timetracker/u/months/2026-01') && A.st.status === 'off') }
{ // ---- three devices, random edits, everything converges
  let seed = 11; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
  const cloud = makeCloud(), devs = [device(cloud), device(cloud), device(cloud)]
  devs.forEach(d => d.sync.start('u')); await sleep(60)
  for (let i = 0; i < 40; i++) { const d = devs[rnd(3)]; d.edit(D, rnd(20), rnd(3) === 0 ? '' : String(rnd(9))); if (rnd(4) === 0) await sleep(rnd(20)) }
  await sleep(500)
  const same = devs.every(d => JSON.stringify(d.st.days[D].slots) === JSON.stringify(cloudDay(cloud, D).slots))
  ok('three devices making 40 random edits to one day all end up identical to the cloud', same, devs.map(d => d.st.days[D].slots.slice(0, 20).join('')).join(' | '))
  devs.forEach(d => d.sync.stop())
}
process.exit(fails ? 1 : 0)
