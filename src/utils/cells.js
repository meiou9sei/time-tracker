// A "cell" is addressed by (date, col): a number 0..47 is a time slot; a string is a field id.
// Fields are the user's own columns after the time slots (see DEFAULT_FIELDS), each with a type.

export const DEFAULT_FIELDS = [
  { id: 'happiness', name: 'Happiness', type: 'number' },
  { id: 'weight', name: 'Weight (lb)', type: 'number' },
  { id: 'calories', name: 'Calories', type: 'number' },
  { id: 'subs', name: 'Subs', type: 'number' },
  { id: 'notes', name: 'Notes', type: 'text' },
]
// "Notes" (id 'notes') is built in: the day's free-text note. It can be renamed and moved, but not removed or made
// another type, and it always exists (older setups that deleted it get it back).
export const NOTES_FIELD_ID = 'notes'
export function withNotesField(list) {
  const have = list.some(f => f.id === NOTES_FIELD_ID)
  const out = have ? list.map(f => (f.id === NOTES_FIELD_ID && f.type !== 'text' ? { ...f, type: 'text' } : f)) : [...list, { id: NOTES_FIELD_ID, name: 'Notes', type: 'text' }]
  return out
}
export const FIELD_TYPES = [['number', 'Number'], ['text', 'Text'], ['yesno', 'Yes / No']]

export const newFieldId = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)

// Cell notes (the little comments) live in day._c, addressed as "#<slot>" or "#<fieldId>".
const isNote = col => typeof col === 'string' && col[0] === '#'

export function getCell(day, col) {
  if (!day) return ''
  if (isNote(col)) return day._c?.[col.slice(1)] ?? ''
  return typeof col === 'string' ? (day[col] ?? '') : (day.slots[col] || '')
}
export function setCell(day, col, value) {
  if (isNote(col)) {
    const c = { ...(day._c || {}) }
    if (value) c[col.slice(1)] = value; else delete c[col.slice(1)]
    const out = { ...day, _c: c }
    if (!Object.keys(c).length) delete out._c
    return out
  }
  if (typeof col === 'string') return { ...day, [col]: value }
  const slots = [...day.slots]
  slots[col] = value
  return { ...day, slots }
}

// Yes/No values are stored as 'y' (yes) / 'n' (no) / 'm' (neutral, shown purple) / '' (blank).
// Per field: `neutral: false` hides the purple option; `flip: true` makes yes red and no green.
export const yesNoOpts = f => ({ neutral: f?.neutral !== false, flip: !!f?.flip })
export const nextYesNo = (v, f) => (v === '' ? 'y' : v === 'y' ? 'n' : v === 'n' && yesNoOpts(f).neutral ? 'm' : '')
export const yesNoGlyph = v => (v === 'y' ? '✓' : v === 'n' ? '✗' : v === 'm' ? '–' : '')
export const yesNoWord = v => (v === 'y' ? 'Yes' : v === 'n' ? 'No' : v === 'm' ? 'Neutral' : '')
const YES = ['y', 'yes', 'true', '1', '✓', 'o']
const NO = ['n', 'no', 'false', '0', '✗', 'x']
const NEUTRAL = ['m', 'maybe', 'neutral', '2', '~', '–', '-']

// Coerce typed/pasted text to what the field accepts. Returns the value to store,
// or null if it doesn't fit (so the cell is left alone).
export function normalizeValue(field, raw) {
  const s = String(raw ?? '').trim()
  if (s === '') return ''
  if (field.type === 'number') { const t = s.replace(/,/g, ''); return isNaN(Number(t)) ? null : t }
  if (field.type === 'yesno') { const l = s.toLowerCase(); return YES.includes(l) ? 'y' : NO.includes(l) ? 'n' : NEUTRAL.includes(l) ? 'm' : null }
  return s
}
