// Storage adapter. Everything goes through this file so Firestore can replace
// localStorage later: keep the same function names and make them async.
//
// Layout (one key per day => maps 1:1 onto Firestore documents later):
//   tt:genres        -> genre/category definitions
//   tt:day:YYYY-MM-DD -> { slots: string[48], <fieldId>: value, ... }   (field values keyed by field id)
//   tt:fields        -> the user's day columns [{ id, name, type }]
//   tt:index         -> list of dates that have data (avoids scanning keys)

import { SLOTS } from './time.js'
import { DEFAULT_GENRES } from './categories.js'
import { DEFAULT_FIELDS } from './cells.js'
import { DEFAULT_GOALS, cleanGoals } from './goals.js'

const GENRES = 'tt:genres'
const INDEX = 'tt:index'
const dayKey = d => `tt:day:${d}`

export function emptyDay() {
  return { slots: Array(SLOTS).fill('') }
}

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch { return fallback }
}

export function loadGenres() { return read(GENRES, DEFAULT_GENRES) }
export function saveGenres(g) { localStorage.setItem(GENRES, JSON.stringify(g)) }

export function loadAllDays() {
  const days = {}
  for (const d of read(INDEX, [])) {
    const v = read(dayKey(d), null)
    if (v) days[d] = { ...emptyDay(), ...v }
  }
  return days
}

export function saveDay(date, day) {
  localStorage.setItem(dayKey(date), JSON.stringify(day))
  const idx = new Set(read(INDEX, []))
  if (!idx.has(date)) { idx.add(date); localStorage.setItem(INDEX, JSON.stringify([...idx].sort())) }
}

export function exportJSON(genres, days, notes = '', fields = DEFAULT_FIELDS, reflections = {}, goals = null) {
  return JSON.stringify({ version: 3, genres, days, notes, fields, reflections, ...(goals ? { goals } : {}) }, null, 1)
}
export function importJSON(text) {
  const o = JSON.parse(text)
  if (!o.genres || !o.days) throw new Error('Not a time-tracker backup')
  return o
}

export function loadTheme() { return localStorage.getItem('tt:theme') || 'system' }
export function saveTheme(t) { localStorage.setItem('tt:theme', t) }

export function loadPref(key, fallback) { return localStorage.getItem('tt:' + key) ?? fallback }
export function savePref(key, value) { localStorage.setItem('tt:' + key, String(value)) }

export function loadNotes() { return localStorage.getItem('tt:notes') || '' }
export function saveNotes(t) { localStorage.setItem('tt:notes', t) }

export function loadFields() { return read('tt:fields', DEFAULT_FIELDS) }
export function saveFields(f) { localStorage.setItem('tt:fields', JSON.stringify(f)) }

export function loadGoals() { return cleanGoals(read('tt:goals', DEFAULT_GOALS)) }
export function saveGoals(g) { localStorage.setItem('tt:goals', JSON.stringify(g)) }

export function loadReflections() { return read('tt:reflections', {}) }
export function saveReflections(r) { localStorage.setItem('tt:reflections', JSON.stringify(r)) }

// Cloud sync bookkeeping: when each synced section (genres, fields, …) was last edited, and which days
// this device has seen in the cloud (so a day deleted elsewhere is removed here instead of re-uploaded).
export function loadMetaU() { return read('tt:metaU', {}) }
export function saveMetaU(u) { localStorage.setItem('tt:metaU', JSON.stringify(u)) }
export function loadKnown() { return read('tt:known', []) }
export function saveKnown(list) { localStorage.setItem('tt:known', JSON.stringify(list)) }

export function removeDay(date) {
  localStorage.removeItem(dayKey(date))
  const idx = read(INDEX, []).filter(d => d !== date)
  localStorage.setItem(INDEX, JSON.stringify(idx))
}
export function clearAllDays() {
  for (const d of read(INDEX, [])) localStorage.removeItem(dayKey(d))
  localStorage.setItem(INDEX, '[]')
}

export function loadClock() { return Number(localStorage.getItem('tt:hlc')) || 0 }
export function saveClock(v) { localStorage.setItem('tt:hlc', String(v)) }
