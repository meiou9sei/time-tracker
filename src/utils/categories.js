// Genres are numbered groups ("1" creative); categories are sub-items ("1.1").
// Each genre has ONE base color; its categories are auto-shaded from it.

const BASE_GENRES = [
  { id: '1', name: 'Creative', color: '#e53935', subs: [['1.1', 'YouTube video work'], ['1.2', 'Blender / arts']] },
  { id: '2', name: 'Video games', color: '#1e40af', subs: [['2.1', 'League of Legends'], ['2.2', 'Video games']] },
  { id: '3', name: 'Language learning', color: '#fb8c00', subs: [['3.1', 'German'], ['3.2', 'Japanese'], ['3.3', 'English'], ['3.4', 'Spanish'], ['3.5', 'Chinese'], ['3.6', 'ASL']] },
  { id: '4', name: 'Exercise & health', color: '#22c55e', subs: [['4.1', 'Lifting / general exercise'], ['4.2', 'Bouldering'], ['4.3', 'Walking'], ['4.4', 'Cycling']] },
  { id: '6', name: 'Relationships', color: '#ec4899', subs: [['6.1', 'Girlfriend'], ['6.2', 'Family'], ['6.3', 'Friends'], ['6.4', 'General social'], ['6.5', 'Dating']] },
  { id: '8', name: 'Misc tasks', color: '#9ca3af', subs: [['8.1', 'Sleep'], ['8.2', 'Transport'], ['8.3', 'Routine indoors'], ['8.4', 'Errands'], ['8.5', 'Cooking']] },
  { id: '0', name: 'Time I don’t like', color: '#4a2c17', subs: [['0.1', 'Waste'], ['0.2', 'Nuclear waste'], ['0.3', 'Work'], ['0.4', 'Civic']] },
]
// The definitions you wrote when you first described your categories. New installs start with these;
// existing setups get them only if you press "Fill in my starter descriptions" in Settings.
export const STARTER_DESCRIPTIONS = {
  '1': 'My creative endeavours',
  '2': 'Video games',
  '3': 'Language-learning hobby',
  '4': 'Exercise and health related',
  '6': 'Relationships',
  '8': 'General misc tasks',
  '0': 'Time I don’t like',
  '0.1': 'When I waste time scrolling or whatever',
  '0.2': 'Emotionally sad times, or depressed',
  '0.3': 'Corporate work, my employment',
  '0.4': 'Stuff like poll working at elections. I actually like it, but I group it here because it counts as “work”',
  '8.3': 'Routine stuff indoors: getting ready in the morning, getting ready for bed, eating food',
}
export const DEFAULT_GENRES = BASE_GENRES.map(g => ({
  id: g.id, name: g.name, color: g.color, desc: STARTER_DESCRIPTIONS[g.id] || '',
  subs: g.subs.map(([id, name]) => ({ id, name, desc: STARTER_DESCRIPTIONS[id] || '' })),
}))

// Add the starter descriptions to any genre/category that matches a default (same number and name) and has none yet.
export function fillStarterDescriptions(genres) {
  const nameOf = id => { for (const g of BASE_GENRES) { if (g.id === id) return g.name; for (const [sid, n] of g.subs) if (sid === id) return n } }
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()
  let added = 0
  const out = genres.map(g => {
    let desc = g.desc
    if (!desc && STARTER_DESCRIPTIONS[g.id] && same(g.name, nameOf(g.id))) { desc = STARTER_DESCRIPTIONS[g.id]; added++ }
    const subs = g.subs.map(s => {
      if (s.desc || !STARTER_DESCRIPTIONS[s.id] || !same(s.name, nameOf(s.id))) return s
      added++
      return { ...s, desc: STARTER_DESCRIPTIONS[s.id] }
    })
    return { ...g, desc: desc || '', subs }
  })
  return { genres: out, added }
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
}
function mix(rgb, target, t) { return rgb.map((v, i) => v + (target[i] - v) * t) }

// Shade i of n: darkest -> lightest around the base color.
export function shade(base, i, n) {
  const rgb = hexToRgb(base)
  const t = n <= 1 ? 0 : i / (n - 1)        // 0..1
  const amt = -0.3 + t * 0.85               // -0.3 (darker) .. +0.55 (lighter)
  return rgbToHex(amt < 0 ? mix(rgb, [0, 0, 0], -amt) : mix(rgb, [255, 255, 255], amt))
}

export function textOn(hex) {
  const [r, g, b] = hexToRgb(hex)
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111' : '#fff'
}

// id -> { id, name, genreId, genreName, color, fg }
// What did the user mean by this typed text? A category id as typed ("4.2"), or digits with the dot left out ("42" for 4.2).
// Returns the category id, or null when nothing matches, or when the shortcut is ambiguous (e.g. "111" = 11.1 or 1.11).
export function resolveTyped(lookup, text) {
  const t = String(text || '').trim()
  if (!t) return null
  if (lookup[t]) return t
  if (!/^\d{2,}$/.test(t)) return null
  const hits = Object.keys(lookup).filter(id => id.replace(/\./g, '') === t)
  return hits.length === 1 ? hits[0] : null
}

export function buildLookup(genres) {
  const map = {}
  for (const g of genres) {
    g.subs.forEach((s, i) => {
      const color = shade(g.color, i, g.subs.length)
      map[s.id] = { id: s.id, name: s.name, desc: s.desc || '', genreId: g.id, genreName: g.name, genreDesc: g.desc || '', color, fg: textOn(color) }
    })
  }
  return map
}

// Next free id in a genre: genre "3" with 3.1..3.6 -> "3.7"
export function nextSubId(genre) {
  const used = genre.subs.map(s => parseInt(s.id.split('.')[1], 10)).filter(n => !isNaN(n))
  return `${genre.id}.${(used.length ? Math.max(...used) : 0) + 1}`
}
export function nextGenreId(genres) {
  const used = genres.map(g => parseInt(g.id, 10)).filter(n => !isNaN(n))
  return String(used.length ? Math.max(...used) + 1 : 1)
}

// ---- sorting / renumbering ---------------------------------------------------------
export const cmpId = (a, b) => a.localeCompare(b, undefined, { numeric: true })
export function sortGenres(genres) {
  return genres
    .map(g => ({ ...g, subs: [...g.subs].sort((a, b) => cmpId(a.id, b.id)) }))
    .sort((a, b) => cmpId(a.id, b.id))
}

const reId = (gen, id, map) => ({ ...gen, id, subs: gen.subs.map(s => ({ ...s, id: map[s.id] ?? s.id })) })

// Change a genre's number ("3" -> "7"); its categories follow (3.1 -> 7.1).
// If the number is taken, the two genres swap. Returns { genres, map } (map: oldId -> newId)
// so the caller can migrate logged days, or { error } / { noop }.
export function renumberGenre(genres, gid, raw) {
  if (!/^\d+$/.test(String(raw).trim())) return { error: 'Genre numbers must be whole numbers, like 7.' }
  const n = String(parseInt(raw, 10))
  if (n === gid) return { noop: true }
  const g = genres.find(x => x.id === gid)
  const other = genres.find(x => x.id === n)
  const map = {}
  const move = (gen, to) => gen.subs.forEach(s => { map[s.id] = to + s.id.slice(gen.id.length) })
  move(g, n)
  if (other) move(other, gid)
  const out = genres.map(x => (x === g ? reId(x, n, map) : x === other ? reId(x, gid, map) : x))
  return { genres: sortGenres(out), map, swap: other ? other.name : null }
}

// Change one category's number within its genre ("3.2" -> "3.9"); swaps if taken.
export function renumberSub(genres, gid, sid, raw) {
  if (!/^\d+$/.test(String(raw).trim())) return { error: 'Category numbers must be whole numbers, like 4.' }
  const newId = `${gid}.${parseInt(raw, 10)}`
  if (newId === sid) return { noop: true }
  const g = genres.find(x => x.id === gid)
  const other = g.subs.find(s => s.id === newId)
  const map = { [sid]: newId }
  if (other) map[newId] = sid
  const out = genres.map(x => (x === g ? { ...x, subs: x.subs.map(s => ({ ...s, id: map[s.id] ?? s.id })) } : x))
  return { genres: sortGenres(out), map, swap: other ? other.name : null }
}

// ---- colors for new genres ----------------------------------------------------------
// Distinct starter palette (the top row of the usual color-picker swatches).
export const PALETTE = ['#ff2600', '#ff9300', '#fffb00', '#00f900', '#00fdff', '#0433ff', '#942192', '#ff40ff', '#aa7942', '#ffffff', '#919191', '#000000']

const dist = (a, b) => { const x = hexToRgb(a), y = hexToRgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) }
const hslToHex = (h, s, l) => {
  const a = s * Math.min(l, 1 - l)
  const f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)) }
  return rgbToHex([f(0) * 255, f(8) * 255, f(4) * 255])
}

const hsl = hex => {
  const [r, g, b] = hexToRgb(hex).map(v => v / 255)
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s, l }
}
// "Too close to read as a different genre": same hue family at similar lightness, or both greys.
function similar(a, b) {
  const x = hsl(a), y = hsl(b)
  const grey = c => c.s < 0.2 || c.l < 0.06 || c.l > 0.94
  if (grey(x) && grey(y)) return Math.abs(x.l - y.l) < 0.25
  if (grey(x) !== grey(y)) return false
  const dh = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h))
  return dh < 22 && Math.abs(x.l - y.l) < 0.3
}

// First palette color not already close to an existing genre color; when the palette
// is used up, the random color that is farthest from everything already in use.
export function pickNewColor(genres) {
  const used = genres.map(g => g.color)
  const free = PALETTE.find(c => used.every(u => !similar(c, u)))
  if (free) return free
  let best = '#8b5cf6', bestD = -1
  for (let i = 0; i < 60; i++) {
    const c = hslToHex(Math.random() * 360, 0.65 + Math.random() * 0.3, 0.45 + Math.random() * 0.15)
    const d = Math.min(...used.map(u => dist(c, u)))
    if (d > bestD) { best = c; bestD = d }
  }
  return best
}
