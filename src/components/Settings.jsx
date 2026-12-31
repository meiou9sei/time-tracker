import { useEffect, useRef, useState } from 'react'
import { fillStarterDescriptions, nextGenreId, nextSubId, pickNewColor, renumberGenre, renumberSub, shade, sortGenres } from '../utils/categories.js'
import { exportJSON, importJSON } from '../utils/storage.js'
import { toCSV, fromCSV } from '../utils/csv.js'
import { DAY_STYLES, dayColors } from '../utils/dayStyle.js'
import { toISO } from '../utils/time.js'
import { FIELD_TYPES, newFieldId, yesNoOpts } from '../utils/cells.js'
import { SHORTCUTS } from '../utils/shortcuts.js'
import { describe } from '../utils/history.js'
import { download } from '../utils/download.js'
import { BASIC_THEMES, FUN_THEMES } from '../utils/themes.js'
import { gradientColor, gradientOf } from '../utils/gradient.js'
import release from '../release.json'
import changelog from '../changelog.json'


// Number box that commits on blur/Enter, so half-typed numbers never collide with others.
function errorHint(code) {
  if (/permission-denied/.test(code)) return 'Permission denied: the Firestore rule for timetracker/{uid} isn’t published (or doesn’t match) in the Firebase console.'
  if (/unauthorized-domain/.test(code)) return 'This address isn’t an authorized domain for Google sign-in. Add it in Firebase → Authentication → Settings → Authorized domains (sign-in only works on localhost and your GitHub Pages address).'
  if (/popup-blocked/.test(code)) return 'The sign-in pop-up was blocked. Allow pop-ups for this site and try again.'
  if (/unavailable|network/.test(code)) return 'Can’t reach Firebase right now (offline?). Changes are saved here and will sync later.'
  if (/missing-fields/.test(code)) return 'Enter both an email and a password.'
  if (/invalid-credential|wrong-password|user-not-found/.test(code)) return 'Wrong email or password. (No account yet? Use “Create account”.)'
  if (/email-already-in-use/.test(code)) return 'That email already has an account: use “Sign in” instead. If it was created with Google, sign in with Google, then use “Add email sign-in” below.'
  if (/credential-already-in-use/.test(code)) return 'That email is already a separate account, so it can’t be added to this one.'
  if (/weak-password/.test(code)) return 'Choose a password with at least 6 characters.'
  if (/invalid-email/.test(code)) return 'That doesn’t look like a valid email address.'
  if (/operation-not-allowed/.test(code)) return 'Email/password sign-in isn’t switched on yet: Firebase console → Authentication → Sign-in method → Email/Password → Enable.'
  if (/too-many-requests/.test(code)) return 'Too many attempts. Wait a few minutes and try again.'
  if (/requires-recent-login/.test(code)) return 'For security, sign out and back in, then try again.'
  return code
}

// Email + password form. In `link` mode it adds an email login to the account you're already signed in to.
function EmailForm({ emailAuth, link = false, defaultEmail = '' }) {
  const [email, setEmail] = useState(defaultEmail)
  const [pw, setPw] = useState('')
  return (
    <form className="email-form" onSubmit={e => { e.preventDefault(); link ? emailAuth.link(email, pw) : emailAuth.signIn(email, pw) }}>
      <input type="email" autoComplete="email" placeholder="email" value={email} onChange={e => setEmail(e.target.value)} />
      <input type="password" autoComplete={link ? 'new-password' : 'current-password'} placeholder={link ? 'choose a password (6+ characters)' : 'password'}
        value={pw} onChange={e => setPw(e.target.value)} />
      <div className="btn-row">
        {link ? <button type="submit" className="on">Add email sign-in</button> : (
          <>
            <button type="submit" className="on">Sign in</button>
            <button type="button" onClick={() => emailAuth.signUp(email, pw)}>Create account</button>
            <button type="button" onClick={() => emailAuth.reset(email)}>Forgot password?</button>
          </>
        )}
      </div>
    </form>
  )
}

function NumField({ value, onCommit, label, mode = 'numeric' }) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  return (
    <input className="num-in" inputMode={mode} aria-label={label} value={v}
      onChange={e => setV(e.target.value)}
      onKeyDown={e => e.key === 'Enter' && e.target.blur()}
      onBlur={() => { if (v.trim() !== value) onCommit(v.trim()); setV(value) }} />
  )
}

// Mini month calendar: each day's top = date-column color, thin bottom bar = day-column color.
function StylePreview({ style }) {
  const n = new Date()
  const y = n.getFullYear(), m = n.getMonth()
  const dim = new Date(y, m + 1, 0).getDate()
  const lead = (new Date(y, m, 1).getDay() + 6) % 7        // Monday-first
  const cells = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)]
  return (
    <div className="mini-cal">
      {cells.map((d, i) => {
        if (!d) return <span key={i} />
        const c = dayColors(toISO(new Date(y, m, d)), style)
        return <span key={i} className="mc-day" style={{ backgroundImage: c.date ? `linear-gradient(${c.date},${c.date})` : undefined }}>
          {d}<b style={{ background: c.day || 'transparent' }} />
        </span>
      })}
    </div>
  )
}

// **bold** and `code` inside a changelog line
const inlineMd = t => t.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p))

export default function Settings({ goals, signinWarn, setSigninWarn, shiftNote, setShiftNote, initialPane, emailAuth, cloud, onSignIn, onSignOut, onResync, log, onRevert, onClearLog, catKb, setCatKb, reflections, startDate, setStartDate, fields, setFields, notes, theme, setTheme, yearSetting, setYearSetting, dayStyle, setDayStyle, genres, setGenres, onRenumber, days, importDays, replaceAll }) {
  const fileRef = useRef()
  const [pane, setPane] = useState(initialPane || 'general')
  const entries = [...log].reverse()
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false)
    window.addEventListener('online', up); window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])
  const syncText = !online ? 'offline: changes are saved here and will sync when you’re back online'
    : cloud.status === 'syncing' ? 'syncing…' : cloud.status === 'synced' ? '✓ up to date' : cloud.status === 'error' ? 'problem' : cloud.status
  const thisYear = new Date().getFullYear()
  const dataYears = Object.keys(days).map(d => +d.slice(0, 4))
  const years = []
  for (let y = Math.min(thisYear - 1, ...dataYears); y <= thisYear + 1; y++) years.push(y)

  const upd = (gid, patch) => setGenres(genres.map(g => (g.id === gid ? { ...g, ...patch } : g)))
  const updSub = (gid, sid, patch) =>
    setGenres(genres.map(g => (g.id === gid ? { ...g, subs: g.subs.map(s => (s.id === sid ? { ...s, ...patch } : s)) } : g)))
  const starter = fillStarterDescriptions(genres)
  const addSub = g => upd(g.id, { subs: [...g.subs, { id: nextSubId(g), name: 'new category' }] })
  const delSub = (g, sid) => {
    const used = Object.values(days).some(d => d.slots.includes(sid))
    if (used && !confirm(`${sid} is used in logged days. Delete anyway? (those slots keep the id but lose their color)`)) return
    upd(g.id, { subs: g.subs.filter(s => s.id !== sid) })
  }
  const addGenre = () => {
    const id = nextGenreId(genres)
    setGenres(sortGenres([...genres, { id, name: 'New genre', color: pickNewColor(genres), subs: [{ id: id + '.1', name: 'new category' }] }]))
  }
  const delGenre = g => { if (confirm(`Delete genre ${g.id} and all its categories?`)) setGenres(genres.filter(x => x.id !== g.id)) }

  const renum = (r, what) => {
    if (r.noop) return
    if (r.error) { alert(r.error); return }
    if (r.swap && !confirm(`${what} is taken by “${r.swap}”. Swap the two numbers?`)) return
    onRenumber(r.genres, r.map)
  }

  // color-by-value options for a Number field (red = low, green = high)
  const setGrad = (f, patch) => setFields(fields.map(x => (x.id === f.id ? { ...x, gradient: { ...gradientOf(x), ...patch } } : x)))
  const toggleGrad = f => {
    const g = gradientOf(f)
    if (g.on) return setGrad(f, { on: false })
    const vals = Object.values(days).map(d => parseFloat(d[f.id])).filter(n => !isNaN(n))   // start from the range you've actually logged
    const lo = vals.length ? Math.floor(Math.min(...vals)) : g.min, hi = vals.length ? Math.ceil(Math.max(...vals)) : g.max
    setGrad(f, { on: true, ...(f.gradient ? {} : { min: lo, max: hi > lo ? hi : lo + 1 }) })
  }
  const setBound = (f, key, raw) => {
    const n = parseFloat(raw)
    if (isNaN(n)) return
    const g = gradientOf(f), next = { ...g, [key]: n }
    if (!(next.max > next.min)) { alert('The maximum has to be bigger than the minimum.'); return }
    setGrad(f, { [key]: n })
  }
  const moveField = (i, d) => { const a = [...fields]; [a[i], a[i + d]] = [a[i + d], a[i]]; setFields(a) }
  const delField = f => {
    if (f.id === 'notes') return
    const used = Object.values(days).some(d => (d[f.id] ?? '') !== '')
    if (confirm(`Delete the “${f.name}” column?${used ? ' Its logged values stay in your backups but disappear from the app.' : ''}`)) setFields(fields.filter(x => x.id !== f.id))
  }

  const onFile = async e => {
    const f = e.target.files[0]
    if (!f) return
    const text = await f.text()
    try {
      if (f.name.endsWith('.json')) { const o = importJSON(text); if (confirm('Replace ALL data with this backup?')) replaceAll(o.genres, o.days, o.notes, o.fields, o.reflections, o.goals) }
      else {
        let res = fromCSV(text, fields)
        if (res.unmatched.length && confirm(`These columns aren’t fields yet: ${res.unmatched.map(u => `${u.name} (${u.type})`).join(', ')}.\n\nAdd them as new fields?`)) {
          const f2 = [...fields, ...res.unmatched.map(u => ({ id: newFieldId(), name: u.name, type: u.type }))]
          setFields(f2)
          res = fromCSV(text, f2)
        }
        importDays(res.days)
        alert(`Imported ${Object.keys(res.days).length} days`)
      }
    } catch (err) { alert('Import failed: ' + err.message) }
    e.target.value = ''
  }

  return (
    <div className="settings">
      <div className="seg subtabs">
        {[['general', 'General'], ['fields', 'Day fields'], ['categories', 'Categories'], ['shortcuts', 'Shortcuts'], ['data', 'Data & history'], ['changelog', 'Changelog']].map(([k, l]) => (
          <button key={k} className={pane === k ? 'on' : ''} onClick={() => setPane(k)}>{l}</button>
        ))}
      </div>

      <section hidden={pane !== 'general'}>
        <h2>Appearance</h2>
        <div className="btn-row">
          {BASIC_THEMES.map(([k, label]) => (
            <button key={k} className={theme === k ? 'on' : ''} onClick={() => setTheme(k)}>{label}</button>
          ))}
        </div>
        <small>“System” follows your device’s light/dark setting.</small>
        <h3 className="fun-h">Fun styles</h3>
        <div className="theme-grid">
          {FUN_THEMES.map(t => (
            <button key={t.id} className={'theme-card' + (theme === t.id ? ' on' : '')} onClick={() => setTheme(t.id)} aria-label={`${t.name} style`} aria-pressed={theme === t.id}>
              <span className="tp" data-theme={t.id}>
                <span className="tp-top"><b>{t.emoji} {t.name}</b></span>
                <span className="tp-body"><i className="tp-a" /><i className="tp-b" /><i className="tp-c" /></span>
              </span>
              <small>{t.note}</small>
            </button>
          ))}
        </div>
      </section>

      <section hidden={pane !== 'general'}>
        <h2>Keyboard for category entry</h2>
        <div className="btn-row">
          <button className={catKb === 'number' ? 'on' : ''} onClick={() => setCatKb('number')}>123 Number keypad</button>
          <button className={catKb === 'text' ? 'on' : ''} onClick={() => setCatKb('text')}>ABC Full keyboard</button>
        </div>
        <small>What pops up on a phone when you type a category in the Grid. Number keypad is fastest for ids like 8.1; use the full keyboard to search by name. You can also flip it from the 123/ABC button in the category box.</small>
      </section>

      <section hidden={pane !== 'general'}>
        <h2>Sign-in reminder</h2>
        <label className="check">
          <input type="checkbox" checked={signinWarn} onChange={e => setSigninWarn(e.target.checked)} />
          Show a warning at the top when I'm not signed in
        </label>
        <div><small>Without signing in, nothing syncs to your other devices. The ✕ on the warning hides it until you next open the app.</small></div>
      </section>

      <section hidden={pane !== 'general'}>
        <h2>Note shortcut</h2>
        <label className="check">
          <input type="checkbox" checked={shiftNote} onChange={e => setShiftNote(e.target.checked)} />
          Shift+N adds a note to the selected Grid cell
        </label>
        <div><small>While this is on, a capital N can’t start typing in a cell (press Enter first, or switch this off). Alt+N (⌥N on a Mac), Shift+F2, right-click and the 💬 Note button always work.</small></div>
      </section>

      <section hidden={pane !== 'general'}>
        <h2>Year</h2>
        <select value={yearSetting} onChange={e => setYearSetting(e.target.value)}>
          <option value="auto">Auto (current year)</option>
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <div><small>Which year the Grid, Year view, Stats and Trends open on. A past year opens on its last logged day.</small></div>
      </section>

      <section hidden={pane !== 'general'}>
        <h2>Start date</h2>
        <div className="btn-row">
          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={{ width: 'auto' }} aria-label="start date" />
          {startDate && <button onClick={() => setStartDate('')}>Clear</button>}
        </div>
        <small>The first day you’re tracking. Earlier days are dimmed in the Grid and Year view, Backfill won’t ask you to fill them, and “not logged yet” in Stats only counts from here. You can still edit earlier days.</small>
      </section>

      <section hidden={pane !== 'general'}>
        <h2>Date &amp; day colors</h2>
        <div className="style-grid">
          {DAY_STYLES.map(([k, label]) => (
            <button key={k} className={'style-card' + (dayStyle === k ? ' on' : '')} onClick={() => setDayStyle(k)}>
              <StylePreview style={k} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <small>Top of each day = the Date column color; the thin bar under it = the Day column color.</small>
      </section>

      <section hidden={pane !== 'general'}>
        <h2>About</h2>
        <p className="release-line">Time Tracker · <b>{release.name} {release.major}.{release.minor}</b></p>
      </section>

      <section hidden={pane !== 'data'}>
        <h2>Data</h2>
        <div className="btn-row">
          <button onClick={() => download('time-tracker.csv', toCSV(days, fields), 'text/csv')}>Export CSV</button>
          <button onClick={() => download('time-tracker-backup.json', exportJSON(genres, days, notes, fields, reflections, goals), 'application/json')}>Backup JSON</button>
          <button onClick={() => fileRef.current.click()}>Import CSV / JSON</button>
          <input ref={fileRef} type="file" accept=".csv,.json" hidden onChange={onFile} />
        </div>
        <small>{Object.keys(days).length} days stored locally. CSV matches your sheet: Date, Day, 0:00…23:30, Happiness, Weight, Calories, Subs, Notes.</small>
      </section>

      <section hidden={pane !== 'fields'}>
        <h2>Day fields</h2>
        <small>The columns after the time slots. Number fields get a chart in Trends and can be colored red → green by value between a minimum and maximum you set. Yes/No cells turn green (yes), red (no) or purple (neutral); you can flip the colors or drop the neutral option per field.</small>
        {fields.map((f, i) => (
          <div key={f.id} className="field-edit">
            <input value={f.name} onChange={e => setFields(fields.map(x => (x.id === f.id ? { ...x, name: e.target.value } : x)))} aria-label="field name" />
            <select value={f.type} disabled={f.id === 'notes'} title={f.id === 'notes' ? 'Notes is built in, so it stays a Text field' : undefined} onChange={e => setFields(fields.map(x => (x.id === f.id ? { ...x, type: e.target.value } : x)))} aria-label="field type">
              {FIELD_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <select value={f.where === 'goals' ? 'goals' : 'grid'} disabled={f.id === 'notes'} aria-label="where this field lives" title={f.id === 'notes' ? 'Notes stays on the time grid' : 'Where this field shows up: as a column at the end of the time grid, or in the Goals page table'}
              onChange={e => setFields(fields.map(x => (x.id === f.id ? { ...x, where: e.target.value === 'goals' ? 'goals' : undefined } : x)))}>
              <option value="grid">Time grid</option>
              <option value="goals">Goals page</option>
            </select>
            <button disabled={i === 0} onClick={() => moveField(i, -1)} aria-label="move up">↑</button>
            <button disabled={i === fields.length - 1} onClick={() => moveField(i, 1)} aria-label="move down">↓</button>
            <button onClick={() => delField(f)} aria-label="delete field" disabled={f.id === 'notes'} title={f.id === 'notes' ? 'Notes is built in and can’t be removed (you can rename or move it)' : undefined}>🗑</button>
            {f.type === 'text' && (
              <div className="field-grad">
                <label className="check">
                  <input type="checkbox" checked={!!f.fillColor} onChange={e => setFields(fields.map(x => (x.id === f.id ? { ...x, fillColor: e.target.checked, fillFrom: e.target.checked ? (x.fillFrom ?? toISO(new Date())) : x.fillFrom } : x)))} />
                  Green box when there’s text, red when there isn’t
                </label>
                {f.fillColor && (
                  <>
                    <label className="check">
                      Start from
                      <input type="date" value={f.fillFrom || ''} onChange={e => setFields(fields.map(x => (x.id === f.id ? { ...x, fillFrom: e.target.value } : x)))} aria-label={`${f.name} start date`} />
                    </label>
                    {f.fillFrom && <button type="button" onClick={() => setFields(fields.map(x => (x.id === f.id ? { ...x, fillFrom: '' } : x)))}>Color all days</button>}
                    <span className="dim fill-note">Days before the start date, and days that haven’t happened yet, never turn red.</span>
                  </>
                )}
              </div>
            )}
            {f.type === 'yesno' && (() => {
              const o = yesNoOpts(f)
              const patch = p => setFields(fields.map(x => (x.id === f.id ? { ...x, ...p } : x)))
              return (
                <div className="field-grad">
                  <span className="yn-preview">
                    <i className={o.flip ? 'bad' : 'good'}>✓</i><i className={o.flip ? 'good' : 'bad'}>✗</i>{o.neutral && <i className="neu">–</i>}
                  </span>
                  <label className="check"><input type="checkbox" checked={o.neutral} onChange={e => patch({ neutral: e.target.checked })} /> Neutral option (purple)</label>
                  <label className="check"><input type="checkbox" checked={o.flip} onChange={e => patch({ flip: e.target.checked })} /> Flip colors (yes = red, no = green)</label>
                </div>
              )
            })()}
            {f.type === 'number' && (() => {
              const g = gradientOf(f)
              return (
                <div className="field-grad">
                  <label className="check"><input type="checkbox" checked={g.on} onChange={() => toggleGrad(f)} /> Color cells by value</label>
                  {g.on && (
                    <>
                      <span className="grad-bar" style={{ background: `linear-gradient(90deg, ${gradientColor(g.reverse ? 1 : 0)}, ${gradientColor(0.5)}, ${gradientColor(g.reverse ? 0 : 1)})` }} />
                      <span className="grad-range">
                        <NumField mode="decimal" label={`${f.name} minimum`} value={String(g.min)} onCommit={v => setBound(f, 'min', v)} />
                        <span>to</span>
                        <NumField mode="decimal" label={`${f.name} maximum`} value={String(g.max)} onCommit={v => setBound(f, 'max', v)} />
                      </span>
                      <label className="check"><input type="checkbox" checked={g.reverse} onChange={e => setGrad(f, { reverse: e.target.checked })} /> Low is good (reverse)</label>
                    </>
                  )}
                </div>
              )
            })()}
          </div>
        ))}
        <button className="add" onClick={() => setFields([...fields, { id: newFieldId(), name: 'New field', type: 'number' }])}>+ add field</button>
      </section>

      <section hidden={pane !== 'categories'}>
        <h2>Genres &amp; categories</h2>
        <small>Edit a number and press Enter. Everything re-sorts by number, and your logged days are updated to match. Using a number that’s taken swaps the two. Descriptions are optional notes to remind you what belongs where: they show next to each category when you pick one.</small>
        {starter.added > 0 && (
          <div className="btn-row" style={{ margin: '8px 0' }}>
            <button onClick={() => setGenres(starter.genres)}>Fill in my starter descriptions ({starter.added})</button>
          </div>
        )}
        {genres.map(g => (
          <div key={g.id} className="genre-card">
            <div className="genre-head">
              <input type="color" value={g.color} onChange={e => upd(g.id, { color: e.target.value })} aria-label="genre color" />
              <NumField label={`genre ${g.id} number`} value={g.id} onCommit={v => renum(renumberGenre(genres, g.id, v), `Genre ${v}`)} />
              <input className="name" value={g.name} onChange={e => upd(g.id, { name: e.target.value })} />
              <button onClick={() => delGenre(g)}>🗑</button>
            </div>
            <input className="desc" placeholder="Describe this genre (optional)" value={g.desc || ''} onChange={e => upd(g.id, { desc: e.target.value })} aria-label={`genre ${g.id} description`} />
            {g.subs.map((s, i) => (
              <div key={s.id} className="sub-row">
                <span className="swatch" style={{ background: shade(g.color, i, g.subs.length) }} />
                <span className="sub-id">{g.id}.<NumField label={`category ${s.id} number`} value={s.id.slice(g.id.length + 1)}
                  onCommit={v => renum(renumberSub(genres, g.id, s.id, v), `${g.id}.${v}`)} /></span>
                <input className="sub-name" value={s.name} onChange={e => updSub(g.id, s.id, { name: e.target.value })} />
                <input className="desc" placeholder="description (optional)" value={s.desc || ''} onChange={e => updSub(g.id, s.id, { desc: e.target.value })} aria-label={`category ${s.id} description`} />
                <button onClick={() => delSub(g, s.id)}>✕</button>
              </div>
            ))}
            <button className="add" onClick={() => addSub(g)}>+ category</button>
          </div>
        ))}
        <button className="add" onClick={addGenre}>+ new genre</button>
      </section>

      <section hidden={pane !== 'changelog'}>
        <h2>Changelog</h2>
        <small>What changed in each release, newest first.</small>
        {changelog.map(r => (
          <details key={r.version} className="rel" open={r.version === `${release.major}.${release.minor}`}>
            <summary><b>{r.name} {r.version}</b> <span className="dim">{r.date}{r.label ? ` · ${r.label}` : ''}{r.version === `${release.major}.${release.minor}` ? ' · this version' : ''}</span></summary>
            {r.subject && <p className="rel-subject">{r.subject}</p>}
            <ul>{r.items.map((it, i) => <li key={i}>{it.kind && <span className={'rel-kind ' + it.kind.toLowerCase()}>{it.kind}</span>}{inlineMd(it.text)}</li>)}</ul>
          </details>
        ))}
      </section>

      <section hidden={pane !== 'shortcuts'}>
        <div>
          <h2>Shortcuts</h2>
          <small>“Ctrl” is ⌘ on a Mac. These all work in the Grid.</small>
          {SHORTCUTS.map(g => (
            <div key={g.group} className="sc-group">
              <h3>{g.group}</h3>
              {g.items.map(([keys, what]) => (
                <div key={keys} className="sc-row">
                  <span className="sc-keys">{keys.split(' · ').map((k, i) => <span key={i}>{i > 0 && <em> · </em>}<kbd>{k}</kbd></span>)}</span>
                  <span className="sc-what">{what}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section hidden={pane !== 'data'}>
        <h2>Cloud sync</h2>
        {!cloud.user ? (
          <>
            <div className="btn-row"><button className="on" onClick={onSignIn}>Sign in with Google</button></div>
            <div className="or-line"><span>or with email</span></div>
            <EmailForm emailAuth={emailAuth} />
            <small>Signs in so your days, categories, fields and notes are saved to your account and shared between your devices. Everything also stays on this device, so it works offline. Google and email are separate logins: use the same one on every device (or add an email login to your Google account once you’re signed in).</small>
          </>
        ) : (
          <>
            <div>Signed in as <b>{cloud.user.email}</b> · <span className={'sync-state ' + cloud.status}>{syncText}</span></div>
            <div className="btn-row">
              <button onClick={onResync}>Sync now</button>
              <button onClick={onSignOut}>Sign out</button>
            </div>
            <small>Signing out keeps the data on this device; it just stops syncing.</small>
            {cloud.user.providers?.includes('google.com') && !cloud.user.providers.includes('password') && (
              <details className="link-email">
                <summary>Add email sign-in to this account</summary>
                <small>Lets you also sign in with an email and password, and it stays the same account with the same data.</small>
                <EmailForm emailAuth={emailAuth} link defaultEmail={cloud.user.email || ''} />
              </details>
            )}
          </>
        )}
        {cloud.notice && <div className="sync-note">✓ {cloud.notice}</div>}
        {cloud.error && <div className="sync-err">⚠ {errorHint(cloud.error)}</div>}
      </section>

      <section hidden={pane !== 'data'}>
        <h2>Edit history</h2>
        <small>Every batch of edits is saved here (up to 150 batches or 30 days), so Undo still works after a refresh. <b>Restore</b> puts that batch’s cells back to how they were before it; other cells are left alone, and you can undo the restore.</small>
        {entries.length === 0 && <div className="dim hist-empty">No edits yet.</div>}
        <div className="hist-list">
          {entries.slice(0, 60).map(e => {
            const d = describe(e, fields)
            return (
              <div key={e.id} className={'hist-row' + (e.undone ? ' undone' : '')}>
                <span className="hist-when">{d.when}</span>
                <span className="hist-what"><b>{d.dateText}</b> · {d.revert ? 'restored: ' : ''}{d.what}{e.undone && <em> (undone)</em>}</span>
                <button onClick={() => onRevert(e.id)} disabled={!!e.undone}>Restore</button>
              </div>
            )
          })}
        </div>
        {entries.length > 60 && <small>Showing the newest 60 of {entries.length}.</small>}
        {entries.length > 0 && <button className="add" onClick={() => confirm('Clear the edit history? Your data is not affected.') && onClearLog()}>Clear history</button>}
      </section>
    </div>
  )
}
