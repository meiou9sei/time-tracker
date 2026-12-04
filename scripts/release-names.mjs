// Release names, in order, one per `npm run pack` that has new changes: time words, A to Z (X and Y are skipped).
// After the last name the list starts over as "Almanac II", "Bell II", …
export const NAMES = ['Almanac', 'Bell', 'Calends', 'Dusk', 'Epoch', 'Fortnight', 'Gnomon', 'Hourglass', 'Ides', 'Jiffy', 'Kairos', 'Leap', 'Meridian', 'Noon', 'Overtime', 'Pendulum', 'Quarter', 'Rewind', 'Solstice', 'Tempo', 'Ultimo', 'Vigil', 'Weekday', 'Zenith']
const roman = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X']
export const nameFor = n => NAMES[(n - 1) % NAMES.length] + (roman[Math.floor((n - 1) / NAMES.length)] ?? ` #${Math.floor((n - 1) / NAMES.length) + 1}`)
