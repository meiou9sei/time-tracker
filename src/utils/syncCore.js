// Cloud sync logic, kept free of any Firebase imports so it can be tested with a fake Firestore.
// Local storage stays the source of truth for the UI; this layer mirrors it to Firestore:
//   timetracker/{uid}/months/{YYYY-MM}  -> { days: { 'YYYY-MM-DD': { slots, <fieldId>…, _c, _u } } }
//   timetracker/{uid}/meta/main         -> { genres, fields, reflections, notes, goals, <section>_u … }
// Every cell of a day carries the stamp of its last edit (see merge.js); when the same day differs on two devices the days are
// merged cell by cell, newer stamp wins, so edits to different cells of one day are both kept.

import { maxStamp, mergeDay, sameDay } from './merge.js'

export const SECTIONS = ['genres', 'fields', 'reflections', 'notes', 'goals']
export const monthOf = date => date.slice(0, 7)
const clone = x => JSON.parse(JSON.stringify(x))      // also drops `undefined`, which Firestore rejects

const isEmptyDay = d => !d.slots?.some(Boolean) && Object.keys(d).every(k => k === 'slots' || k === '_u')

// Compare local days with the cloud's. A day that exists on both sides but differs is merged cell by cell: if the merge
// differs from what we have we adopt it, and if it differs from what the cloud has we send it. `known` = the dates this
// device has previously seen in the cloud: a known day that is now missing was deleted remotely (e.g. a backup restore on
// another device), so it is removed here; a day that was never in the cloud is new, so it is uploaded.
export function planDays(local, cloud, known = new Set()) {
  const adopt = {}, upload = [], remove = []
  for (const [date, cd] of Object.entries(cloud)) {
    const ld = local[date]
    if (!ld) { adopt[date] = cd; continue }
    if (sameDay(ld, cd)) continue
    const m = mergeDay(ld, cd)
    if (!sameDay(m, ld)) adopt[date] = m
    if (!sameDay(m, cd)) upload.push(date)
  }
  for (const [date, ld] of Object.entries(local)) {
    if (date in cloud) continue
    if (known.has(date)) remove.push(date)
    else if (!isEmptyDay(ld)) upload.push(date)
  }
  return { adopt, upload, remove }
}

const hasContent = v => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.keys(v).length > 0 : !!v)

export function planMeta(values, u, cloud) {
  const adopt = {}, upload = []
  for (const s of SECTIONS) {
    const cv = cloud[s], cu = cloud[s + '_u'] || 0, lu = u[s] || 0
    if (cv !== undefined && cu > lu) adopt[s] = { value: cv, u: cu }
    else if ((cv === undefined && hasContent(values[s])) || (cv !== undefined && lu > cu)) upload.push(s)
  }
  return { adopt, upload }
}

// h: { getDays, getMeta, applyRemoteDays, applyRemoteMeta, removeLocalDays, getKnown, setKnown, onStatus, observe?, debounceMs? }
// fb: the Firestore functions { db, collection, doc, onSnapshot, setDoc, deleteDoc }
export function createSync(h, fb) {
  let uid = null, timer = null, pending = 0
  let unsubs = []
  const dayQ = new Set(), metaQ = new Set(), cloudMonths = new Set()
  const monthRef = m => fb.doc(fb.db, 'timetracker', uid, 'months', m)
  const metaRef = () => fb.doc(fb.db, 'timetracker', uid, 'meta', 'main')

  const track = p => {
    pending++; h.onStatus('syncing')
    return p.then(() => { pending--; if (!pending) h.onStatus('synced') })
      .catch(e => { pending--; h.onStatus('error', e?.code || e?.message || String(e)); console.error('sync write failed', e) })
  }
  const outDay = d => { const c = clone(d); if (!c._u) c._u = 1; return c }

  function flush() {
    timer = null
    if (!uid) return
    const days = h.getDays(), byMonth = {}
    for (const d of dayQ) if (days[d]) (byMonth[monthOf(d)] ||= {})[d] = outDay(days[d])
    dayQ.clear()
    // mergeFields replaces each listed day wholesale (so a deleted cell note really disappears) and leaves other days alone
    for (const [m, map] of Object.entries(byMonth)) {
      track(fb.setDoc(monthRef(m), { days: map }, { mergeFields: Object.keys(map).map(d => `days.${d}`) }))
      cloudMonths.add(m)
    }
    if (metaQ.size) {
      const meta = h.getMeta(), out = {}, fieldsList = []
      for (const s of metaQ) {
        out[s] = clone(meta.values[s] ?? (s === 'notes' ? '' : s === 'reflections' ? {} : []))
        out[s + '_u'] = meta.u[s] || 1
        fieldsList.push(s, s + '_u')
      }
      metaQ.clear()
      track(fb.setDoc(metaRef(), out, { mergeFields: fieldsList }))
    }
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(flush, h.debounceMs ?? 800) }

  function start(newUid) {
    stop()
    uid = newUid
    h.onStatus('syncing')
    unsubs.push(fb.onSnapshot(fb.collection(fb.db, 'timetracker', uid, 'months'), snap => {
      cloudMonths.clear()
      const cloud = {}
      snap.docs.forEach(d => { cloudMonths.add(d.id); Object.assign(cloud, d.data().days || {}) })
      if (snap.metadata.fromCache) return                       // wait for the server's answer before comparing (a stale cache must not overwrite newer cloud data)
      let seen = 0
      for (const d of Object.values(cloud)) seen = Math.max(seen, maxStamp(d))
      h.observe?.(seen)                                         // move our clock past everything we've seen, so our next edit counts as newer
      const { adopt, upload, remove } = planDays(h.getDays(), cloud, new Set(h.getKnown()))
      h.setKnown(Object.keys(cloud))
      if (remove.length) h.removeLocalDays(remove)
      if (Object.keys(adopt).length) h.applyRemoteDays(adopt)
      upload.forEach(d => dayQ.add(d))
      if (upload.length) schedule(); else if (!pending) h.onStatus('synced')
    }, err => h.onStatus('error', err?.code || err?.message)))
    unsubs.push(fb.onSnapshot(metaRef(), snap => {
      if (snap.metadata.fromCache) return
      const meta = h.getMeta()
      const cloudMeta = snap.exists() ? snap.data() : {}
      h.observe?.(Math.max(0, ...SECTIONS.map(x => cloudMeta[x + '_u'] || 0)))
      const { adopt, upload } = planMeta(meta.values, meta.u, cloudMeta)
      if (Object.keys(adopt).length) h.applyRemoteMeta(adopt)
      upload.forEach(s => metaQ.add(s))
      if (upload.length) schedule()
    }, err => h.onStatus('error', err?.code || err?.message)))
  }

  function stop() {
    unsubs.forEach(u => u()); unsubs = []
    clearTimeout(timer); timer = null
    dayQ.clear(); metaQ.clear(); cloudMonths.clear()
    uid = null; pending = 0
    h.onStatus('off')
  }

  return {
    start, stop,
    resync() { const u = uid; if (u) start(u) },
    queueDay(date) { if (uid) { dayQ.add(date); schedule() } },
    queueMeta(section) { if (uid) { metaQ.add(section); schedule() } },
    // After restoring a backup: make the cloud match the given days exactly (old months are deleted).
    replaceCloud(daysObj) {
      if (!uid) return
      const byMonth = {}
      for (const [d, v] of Object.entries(daysObj)) if (!isEmptyDay(v)) (byMonth[monthOf(d)] ||= {})[d] = outDay(v)
      for (const [m, map] of Object.entries(byMonth)) { track(fb.setDoc(monthRef(m), { days: map })); cloudMonths.add(m) }
      for (const m of [...cloudMonths]) if (!byMonth[m]) { track(fb.deleteDoc(monthRef(m))); cloudMonths.delete(m) }
      SECTIONS.forEach(s => metaQ.add(s)); dayQ.clear(); schedule()
    },
  }
}
