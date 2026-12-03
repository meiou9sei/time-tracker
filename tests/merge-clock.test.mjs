// The cell-by-cell day merge and the clock that stamps edits.
import { mergeDay, applyEdit, touchCells, sameDay, maxStamp, pruneT, baseOf } from '../src/utils/merge.js'
import { createClock } from '../src/utils/clock.js'
import { emptyDay } from '../src/utils/storage.js'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const day = (o = {}) => ({ ...emptyDay(), ...o })

// --- different cells of the same (brand new) day
const A = applyEdit(day(), 10, '8.1', 1000), B = applyEdit(day(), 11, '1.1', 1005)
const m1 = mergeDay(A, B), m2 = mergeDay(B, A)
ok('two devices edit different slots of a new day: both edits survive', m1.slots[10] === '8.1' && m1.slots[11] === '1.1', JSON.stringify(m1.slots.slice(9, 13)))
ok('…and the merge is the same whichever side runs it (devices converge)', sameDay(m1, m2))
// --- same cell: newer wins
const C = applyEdit(day(), 10, '2.1', 2000)
ok('same slot: the newer stamp wins on both sides', mergeDay(A, C).slots[10] === '2.1' && mergeDay(C, A).slots[10] === '2.1')
// --- clearing a cell is an edit too (undo must not resurrect)
const filled = applyEdit(day(), 10, '8.1', 1000), cleared = applyEdit(filled, 10, '', 3000)
ok('a later clear beats an earlier fill (an undo is not undone by the merge)', mergeDay(filled, cleared).slots[10] === '' && mergeDay(cleared, filled).slots[10] === '')
// --- fields and cell notes
const f1 = applyEdit(day(), 'weight', '163', 1000), s1 = applyEdit(day(), 3, '4.2', 1001)
const mf = mergeDay(f1, s1)
ok('a field edit on one device and a slot edit on another both survive', mf.weight === '163' && mf.slots[3] === '4.2')
const n1 = applyEdit(day(), '#5', 'climbed', 1000), n2 = applyEdit(n1, '#5', '', 2000)
ok('a deleted cell note stays deleted after a merge', !mergeDay(n1, n2)._c && !mergeDay(n2, n1)._c)
ok('a note added on one device and a slot edit on another both survive', mergeDay(applyEdit(day(), '#7', 'hello', 5), applyEdit(day(), 1, '3.1', 6))._c?.['7'] === 'hello')
// --- days saved before per-cell stamps existed
const legacyOld = day({ slots: Object.assign(Array(48).fill(''), { 5: 'OLD' }), _u: 100 }), legacyNew = day({ slots: Object.assign(Array(48).fill(''), { 5: 'NEW' }), _u: 200 })
ok('legacy days (no per-cell stamps): the newer day wins as a whole, as before', mergeDay(legacyOld, legacyNew).slots[5] === 'NEW' && mergeDay(legacyNew, legacyOld).slots[5] === 'NEW')
const upgraded = applyEdit(legacyOld, 6, 'X', 300)             // editing a legacy day keeps its old cells dated at the old stamp
ok('first per-cell edit on a legacy day records a base stamp for the untouched cells', baseOf(upgraded) === 100 && upgraded._t['6'] === 300, JSON.stringify({ b: upgraded._b, t: upgraded._t }))
ok('…so an older untouched cell loses to a newer one from elsewhere, but the new edit wins', mergeDay(upgraded, legacyNew).slots[5] === 'NEW' && mergeDay(upgraded, legacyNew).slots[6] === 'X')
// --- equal stamps still converge
const t1 = applyEdit(day(), 2, 'a', 50), t2 = applyEdit(day(), 2, 'b', 50)
ok('identical stamps with different values: both sides pick the same one', mergeDay(t1, t2).slots[2] === mergeDay(t2, t1).slots[2])
// --- convergence with three replicas and random edits
let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
let diverged = 0
for (let trial = 0; trial < 200; trial++) {
  let reps = [day(), day(), day()], stamp = 1
  for (let k = 0; k < 12; k++) { const r = rnd(3); const kind = rnd(3); const col = kind === 0 ? rnd(48) : kind === 1 ? ['weight', 'happiness'][rnd(2)] : '#' + rnd(4); const val = rnd(4) === 0 ? '' : String(rnd(9)); reps[r] = applyEdit(reps[r], col, val, stamp++) }
  const order = [[0, 1, 2], [2, 1, 0], [1, 2, 0]].map(p => p.reduce((acc, i) => mergeDay(acc, reps[i]), day()))
  if (!(sameDay(order[0], order[1]) && sameDay(order[1], order[2]))) diverged++
}
ok('200 random 3-device edit histories merge to the same day in any order', diverged === 0, `${diverged} diverged`)
// --- helpers
ok('maxStamp finds the latest stamp', maxStamp(applyEdit(applyEdit(day(), 1, 'x', 10), 2, 'y', 99)) === 99)
const old = applyEdit(applyEdit(day(), 1, 'x', 10), 2, 'y', 20)
const pr = pruneT(old, '2026-01-01', '2026-12-15')
ok('stamps older than 14 days are dropped (the day keeps one stamp)', !pr._t && baseOf(pr) === 20 && pr.slots[1] === 'x')
ok('recent days keep their per-cell stamps', pruneT(old, '2026-12-10', '2026-12-15') === old)
ok('touchCells stamps several cells at once', touchCells(day(), [1, 2, 'weight'], 77)._t['2'] === 77 && touchCells(day(), [1], 77)._u === 77)

// --- the clock
let wall = 1000, saved = 0
const clk = createClock({ now: () => wall, load: () => 0, save: v => (saved = v) })
ok('clock follows real time', clk.next() === 1000)
ok('…but never repeats or goes backwards if time stalls', clk.next() === 1001 && clk.next() === 1002)
clk.observe(5000)
ok('after seeing a later stamp from another device, its next stamp is later still (even with a slow clock)', clk.next() === 5001 && wall === 1000)
wall = 9000
ok('…and returns to real time when that is ahead', clk.next() === 9000 && saved === 9000)
const restored = createClock({ now: () => 10, load: () => 9000 })
ok('the last stamp is remembered across restarts', restored.next() === 9001)
process.exit(fails ? 1 : 0)
