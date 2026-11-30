// A "cell" is addressed by (date, col): a number 0..47 is a time slot; a string is a field id.
// Fields are the user's own columns after the time slots (see DEFAULT_FIELDS), each with a type.

export const DEFAULT_FIELDS = [
  { id: 'happiness', name: 'Happiness', type: 'number' },
  { id: 'weight', name: 'Weight (lb)', type: 'number' },
  { id: 'calories', name: 'Calories', type: 'number' },
  { id: 'subs', name: 'Subs', type: 'number' },
  { id: 'notes', name: 'Notes', type: 'text' },
]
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

// Yes/No values are stored as 'y' / 'n' / ''.
export const nextYesNo = v => (v === '' ? 'y' : v === 'y' ? 'n' : '')
const YES = ['y', 'yes', 'true', '1', '✓']
const NO = ['n', 'no', 'false', '0', '✗']

// Coerce typed/pasted text to what the field accepts. Returns the value to store,
// or null if it doesn't fit (so the cell is left alone).
export function normalizeValue(field, raw) {
  const s = String(raw ?? '').trim()
  if (s === '') return ''
  if (field.type === 'number') { const t = s.replace(/,/g, ''); return isNaN(Number(t)) ? null : t }
  if (field.type === 'yesno') { const l = s.toLowerCase(); return YES.includes(l) ? 'y' : NO.includes(l) ? 'n' : null }
  return s
}
