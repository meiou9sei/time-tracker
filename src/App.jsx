import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { buildLookup, sortGenres } from './utils/categories.js'
import { loadAllDays, loadGenres, saveDay, saveGenres, emptyDay, loadTheme, saveTheme, loadPref, savePref, loadNotes, saveNotes, loadFields, saveFields, loadReflections, saveReflections, loadMetaU, saveMetaU, loadKnown, saveKnown, removeDay, clearAllDays } from './utils/storage.js'
import { getCell, setCell } from './utils/cells.js'
import { addEntry, loadLog, redoIndex, saveLog, undoIndex } from './utils/history.js'
import Grid from './components/Grid.jsx'
import BlitzTimeline from './components/BlitzTimeline.jsx'
import Settings from './components/Settings.jsx'
import Stats from './components/Stats.jsx'
import YearView from './components/YearView.jsx'
import Trends from './components/Trends.jsx'
import Notes from './components/Notes.jsx'

const TABS = [
  ['blitzA', '⚡ Backfill'],
  ['grid', '▦ Grid'],
  ['year', '▤ Year'],
  ['stats', '📊 Stats'],
  ['trends', '📈 Trends'],
  ['notes', '📝 Notes'],
  ['settings', '⚙ Setup'],
]

export default function App() {
  // ---- cloud sync plumbing (see src/sync.js). Local storage stays the source of truth; edits are mirrored up.
  const syncRef = useRef(null)                 // the sync controller, once Firebase has loaded
  const fbRef = useRef(null)                   // the lazily-loaded ./sync.js module (Firebase is big; load it after first paint)
  const handlers = useRef({})
  const metaU = useRef(loadMetaU())            // when each synced section was last edited on this device
  const metaVals = useRef({})                  // latest genres / fields / reflections / notes (refreshed every render)
  const touchMeta = s => { metaU.current = { ...metaU.current, [s]: Date.now() }; saveMetaU(metaU.current); syncRef.current?.queueMeta(s) }
  const [cloud, setCloud] = useState({ user: null, status: 'off', error: '', notice: '' })

  const [genres, setGenresState] = useState(() => sortGenres(loadGenres()))
  const [days, setDays] = useState(loadAllDays)
  const [tab, setTab] = useState(() => (matchMedia('(max-width: 700px)').matches ? 'blitzA' : 'grid'))
  const [theme, setThemeState] = useState(loadTheme)   // 'dark' | 'light' | 'system'
  const thisYear = new Date().getFullYear()
  const [fields, setFieldsState] = useState(loadFields)
  const setFields = f => { setFieldsState(f); saveFields(f); touchMeta('fields') }
  const [reflections, setReflectionsState] = useState(loadReflections)   // month / week / year reflections
  const setReflection = (key, text) => {
    setReflectionsState(prev => {
      const next = { ...prev }
      if (text) next[key] = text; else delete next[key]
      saveReflections(next)
      return next
    })
    touchMeta('reflections')
  }
  const [notes, setNotesState] = useState(loadNotes)
  const setNotes = t => { setNotesState(t); saveNotes(t); touchMeta('notes') }
  const [yearSetting, setYearSettingState] = useState(() => loadPref('year', 'auto'))   // 'auto' | '2025'…
  const [dayStyle, setDayStyleState] = useState(() => loadPref('dayStyle', 'combo'))
  const [startDate, setStartDateState] = useState(() => loadPref('start', ''))   // '' = no start date
  const [catKb, setCatKbState] = useState(() => loadPref('catKb', 'number'))   // keyboard for category entry on touch screens
  const setCatKb = v => { setCatKbState(v); savePref('catKb', v) }
  const setStartDate = v => { setStartDateState(v); savePref('start', v) }
  const viewYear = yearSetting === 'auto' ? thisYear : Number(yearSetting)
  const setYearSetting = v => { setYearSettingState(v); savePref('year', v) }
  const setDayStyle = v => { setDayStyleState(v); savePref('dayStyle', v) }
  const setTheme = t => { setThemeState(t); saveTheme(t) }

  useLayoutEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const resolved = theme === 'system' ? (mq.matches ? 'light' : 'dark') : theme
      document.documentElement.dataset.theme = resolved
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'light' ? '#f4f4f8' : '#16161a')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  const lookup = useMemo(() => buildLookup(genres), [genres])

  const setGenres = g => { setGenresState(g); saveGenres(g); touchMeta('genres') }
  const [jump, setJump] = useState(null)   // { date, col } -> open that cell in the Grid
  const openInGrid = (date, col) => { setJump({ date, col }); setTab('grid') }

  // All edits go through applyCells([{date, col, value}]). Every batch is also written to a saved
  // edit log (utils/history.js), which powers Undo/Redo (even after a refresh) and Setup → History.
  const daysRef = useRef(days)
  const logRef = useRef(null)
  if (logRef.current === null) logRef.current = loadLog()
  const [, bump] = useState(0)

  const pushLog = (rec, meta) => { logRef.current = saveLog(addEntry(logRef.current, rec, meta)) }

  const applyCells = useCallback((changes, record = true, meta) => {
    const next = { ...daysRef.current }
    const rec = [], touched = new Set(), now = Date.now()
    for (const { date, col, value } of changes) {
      const cur = next[date] || emptyDay()
      const old = getCell(cur, col)
      if (old === value) continue
      rec.push({ date, col, old, new: value })
      next[date] = { ...setCell(cur, col, value), _u: now }
      touched.add(date)
    }
    if (!rec.length) return []
    touched.forEach(d => { saveDay(d, next[d]); syncRef.current?.queueDay(d) })
    daysRef.current = next
    setDays(next)
    if (record) pushLog(rec, meta)
    bump(n => n + 1)
    return rec
  }, [])

  const undo = useCallback(() => {
    const log = logRef.current, i = undoIndex(log)
    if (i < 0) return
    applyCells(log[i].ch.slice().reverse().map(c => ({ date: c.date, col: c.col, value: c.old })), false)
    log[i].undone = true
    saveLog(log); bump(n => n + 1)
  }, [applyCells])
  const redo = useCallback(() => {
    const log = logRef.current, j = redoIndex(log)
    if (j < 0) return
    applyCells(log[j].ch.map(c => ({ date: c.date, col: c.col, value: c.new })), false)
    delete log[j].undone
    saveLog(log); bump(n => n + 1)
  }, [applyCells])
  // Restore the cells of an older batch to how they were before it (recorded as a new edit, so it can be undone).
  const revertEntry = id => {
    const e = logRef.current.find(x => x.id === id)
    if (!e) return
    applyCells(e.ch.slice().reverse().map(c => ({ date: c.date, col: c.col, value: c.old })), true, { revert: true })
  }
  const clearLog = () => { logRef.current = saveLog([]); bump(n => n + 1) }
  const canUndo = logRef.current.some(e => !e.undone), canRedo = logRef.current.some(e => e.undone)

  const setSlots = useCallback((date, idxs, id) => applyCells(idxs.map(i => ({ date, col: i, value: id }))), [applyCells])
  const setField = useCallback((date, k, v) => applyCells([{ date, col: k, value: v }]), [applyCells])

  // Category numbers changed: rewrite logged slots (map: oldId -> newId) and save the new genres.
  const onRenumber = (newGenres, map) => {
    setGenres(newGenres)
    const next = { ...daysRef.current }
    let changed = false
    for (const [date, day] of Object.entries(next)) {
      if (!day.slots.some(id => Object.prototype.hasOwnProperty.call(map, id))) continue
      next[date] = { ...day, slots: day.slots.map(id => (Object.prototype.hasOwnProperty.call(map, id) ? map[id] : id)), _u: Date.now() }
      saveDay(date, next[date])
      syncRef.current?.queueDay(date)
      changed = true
    }
    if (changed) { daysRef.current = next; setDays(next) }
    const has = v => Object.prototype.hasOwnProperty.call(map, v)
    logRef.current.forEach(e => e.ch.forEach(c => { if (typeof c.col === 'number') { if (has(c.old)) c.old = map[c.old]; if (has(c.new)) c.new = map[c.new] } }))
    saveLog(logRef.current)                             // history follows the new numbers
    bump(n => n + 1)
  }
  const importDays = incoming => {
    clearLog()                                          // an import rewrites days wholesale, so older history no longer lines up
    const now = Date.now()
    for (const [d, v] of Object.entries(incoming)) { incoming[d] = { ...v, _u: now }; saveDay(d, incoming[d]); syncRef.current?.queueDay(d) }
    daysRef.current = { ...daysRef.current, ...incoming }
    setDays(daysRef.current)
  }
  const replaceAll = (g, d, n, f, r) => {
    clearLog()
    setGenres(g)
    if (r && typeof r === 'object') { setReflectionsState(r); saveReflections(r); touchMeta('reflections') }
    if (Array.isArray(f)) setFields(f)
    if (typeof n === 'string') setNotes(n)
    const now = Date.now()
    clearAllDays()
    const fresh = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { ...emptyDay(), ...v, _u: now }]))
    Object.entries(fresh).forEach(([k, v]) => saveDay(k, v))
    daysRef.current = fresh
    setDays(fresh)
    syncRef.current?.replaceCloud(fresh)                // make the cloud match the restored backup exactly
  }

  // ---- cloud sync: what the sync layer needs from the app, and what it tells us
  metaVals.current = { genres, fields, reflections, notes }
  handlers.current = {
    getDays: () => daysRef.current,
    getMeta: () => ({ values: metaVals.current, u: metaU.current }),
    getKnown: () => loadKnown(),
    setKnown: list => saveKnown(list),
    onStatus: (status, error = '') => setCloud(c => (c.status === status && c.error === error ? c : { ...c, status, error })),
    applyRemoteDays: incoming => {
      Object.entries(incoming).forEach(([d, v]) => saveDay(d, v))
      daysRef.current = { ...daysRef.current, ...incoming }
      setDays(daysRef.current)
    },
    removeLocalDays: dates => {
      const next = { ...daysRef.current }
      dates.forEach(d => { delete next[d]; removeDay(d) })
      daysRef.current = next
      setDays(next)
    },
    applyRemoteMeta: adopt => {
      for (const [section, { value, u }] of Object.entries(adopt)) {
        if (section === 'genres') { const g = sortGenres(value); setGenresState(g); saveGenres(g) }
        else if (section === 'fields') { setFieldsState(value); saveFields(value) }
        else if (section === 'reflections') { setReflectionsState(value); saveReflections(value) }
        else if (section === 'notes') { setNotesState(value); saveNotes(value) }
        metaU.current = { ...metaU.current, [section]: u }
      }
      saveMetaU(metaU.current)
    },
  }
  useEffect(() => {
    let dead = false, unwatch = () => {}
    import('./sync.js').then(m => {
      if (dead) return
      fbRef.current = m
      const h = () => handlers.current
      syncRef.current = m.makeSync({
        getDays: () => h().getDays(), getMeta: () => h().getMeta(), getKnown: () => h().getKnown(), setKnown: l => h().setKnown(l),
        onStatus: (s, e) => h().onStatus(s, e), applyRemoteDays: x => h().applyRemoteDays(x), removeLocalDays: x => h().removeLocalDays(x),
        applyRemoteMeta: x => h().applyRemoteMeta(x),
      })
      unwatch = m.watchAuth(u => {
        setCloud(c => ({ ...c, user: u ? { email: u.email, name: u.displayName, providers: u.providerData.map(p => p.providerId) } : null, error: u ? '' : c.error, notice: '' }))
        if (u) syncRef.current.start(u.uid); else syncRef.current.stop()
      })
    }).catch(e => setCloud(c => ({ ...c, error: 'Cloud sync could not load: ' + (e.message || e) })))
    return () => { dead = true; unwatch(); syncRef.current?.stop(); syncRef.current = null }
  }, [])
  const signIn = () => {
    setCloud(c => ({ ...c, error: '' }))
    if (!fbRef.current) { setCloud(c => ({ ...c, error: 'Cloud sync is still loading — try again in a moment.' })); return }
    fbRef.current.signInGoogle().catch(e => { if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') setCloud(c => ({ ...c, error: e.code || e.message })) })
  }
  const signOutCloud = () => fbRef.current?.signOutUser()
  // email + password sign-in (needs Email/Password turned on in the Firebase console)
  const authCall = (needs, fn) => {
    setCloud(c => ({ ...c, error: '', notice: '' }))
    if (!fbRef.current) { setCloud(c => ({ ...c, error: 'Cloud sync is still loading — try again in a moment.' })); return }
    if (needs.some(v => !v)) { setCloud(c => ({ ...c, error: 'missing-fields' })); return }
    return Promise.resolve(fn(fbRef.current)).catch(e => setCloud(c => ({ ...c, error: e.code || e.message })))
  }
  const emailAuth = {
    signIn: (email, pw) => authCall([email, pw], m => m.signInEmail(email.trim(), pw)),
    signUp: (email, pw) => authCall([email, pw], m => m.signUpEmail(email.trim(), pw)),
    reset: email => authCall([email], m => m.resetPassword(email.trim()).then(() => setCloud(c => ({ ...c, notice: `Password reset email sent to ${email.trim()} — check your inbox (and spam).` })))),
    link: (email, pw) => authCall([email, pw], m => m.linkEmail(email.trim(), pw).then(() =>
      setCloud(c => ({ ...c, user: { ...c.user, providers: m.providerIds() }, notice: 'Done: you can now sign in with this email and password too, and it’s the same account and data.' })))),
  }

  const shared = { reflections, startDate, genres, lookup, days, fields, setSlots, setField, applyCells, undo, redo }
  return (
    <div className="app">
      <header>
        <h1>Time Tracker <span className="yr">{viewYear}</span></h1>
        <nav>
          {TABS.map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
          ))}
        </nav>
        {cloud.user && <span className={'cloud ' + cloud.status} title={`Cloud sync: ${cloud.status}${cloud.error ? ' (' + cloud.error + ')' : ''}`}>{cloud.status === 'error' ? '⚠' : cloud.status === 'syncing' ? '⟳' : '☁'}</span>}
        <div className="hist">
          <button onClick={undo} disabled={!canUndo} title="Undo">↶</button>
          <button onClick={redo} disabled={!canRedo} title="Redo">↷</button>
        </div>
      </header>
      <main>
        {tab === 'blitzA' && <BlitzTimeline {...shared} />}
        {tab === 'grid' && <Grid {...shared} viewYear={viewYear} dayStyle={dayStyle} catKb={catKb} setCatKb={setCatKb} jump={jump} clearJump={() => setJump(null)} />}
        {tab === 'year' && <YearView reflections={reflections} setReflection={setReflection} startDate={startDate} viewYear={viewYear} genres={genres} lookup={lookup} days={days} onOpen={openInGrid} />}
        {tab === 'stats' && <Stats reflections={reflections} setReflection={setReflection} startDate={startDate} genres={genres} lookup={lookup} days={days} viewYear={viewYear} fields={fields} />}
        {tab === 'notes' && <Notes notes={notes} setNotes={setNotes} days={days} lookup={lookup} fields={fields} onOpen={openInGrid} />}
        {tab === 'trends' && <Trends startDate={startDate} days={days} viewYear={viewYear} fields={fields} />}
        {tab === 'settings' && <Settings emailAuth={emailAuth} cloud={cloud} onSignIn={signIn} onSignOut={signOutCloud} onResync={() => syncRef.current?.resync()} log={logRef.current} onRevert={revertEntry} onClearLog={clearLog} catKb={catKb} setCatKb={setCatKb} reflections={reflections} startDate={startDate} setStartDate={setStartDate} fields={fields} setFields={setFields} notes={notes} theme={theme} setTheme={setTheme} yearSetting={yearSetting} setYearSetting={setYearSetting} dayStyle={dayStyle} setDayStyle={setDayStyle} genres={genres} setGenres={setGenres} onRenumber={onRenumber} days={days} importDays={importDays} replaceAll={replaceAll} />}
      </main>
    </div>
  )
}
