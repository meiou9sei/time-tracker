export const SLOTS = 48

// Local-time date helpers (toISOString() would shift the day for UTC).
export function toISO(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export function today() { return toISO(new Date()) }
export function parseISO(iso) { return new Date(iso + 'T00:00:00') }
export function addDays(iso, n) {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}
export function dayName(iso) {
  return parseISO(iso).toLocaleDateString('en-US', { weekday: 'long' })
}
export function shortDate(iso) {
  return parseISO(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
export function slotLabel(i) {
  const h = Math.floor(i / 2)
  return `${h}:${i % 2 ? '30' : '00'}`
}
export function currentSlot() {
  const n = new Date()
  return n.getHours() * 2 + (n.getMinutes() >= 30 ? 1 : 0)
}
export function dateRange(start, end) {
  const out = []
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d)
  return out
}
