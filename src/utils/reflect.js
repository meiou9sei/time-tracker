// Reflections are free-text notes on a period. They live in one object keyed by:
//   m:2026-11        a month          w:2026-11-23   a week (keyed by its Monday)      y:2026   a year
import { addDays, parseISO } from './time.js'

export const mondayOf = iso => addDays(iso, -((parseISO(iso).getDay() + 6) % 7))
export const monthKey = iso => 'm:' + iso.slice(0, 7)
export const weekKey = iso => 'w:' + mondayOf(iso)
export const yearKey = y => 'y:' + y
