// Release names work like macOS: a name for each major version (Dawn 1.x, Sunrise 2.x, …) and a plain minor number for every
// `npm run pack` with new changes (Dawn 1.7, Dawn 1.8, …). A new major only starts when you ask: `npm run pack -- --major`.
// The names follow the day, starting at Dawn. After the last one the list starts over as "Dawn II", "Sunrise II", …
export const NAMES = ['Dawn', 'Sunrise', 'Morning', 'Noon', 'Afternoon', 'Golden Hour', 'Sunset', 'Dusk', 'Twilight', 'Midnight', 'Small Hours', 'Daybreak']
const roman = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X']
export const nameFor = major => NAMES[(major - 1) % NAMES.length] + (roman[Math.floor((major - 1) / NAMES.length)] ?? ` #${Math.floor((major - 1) / NAMES.length) + 1}`)
export const labelOf = r => `${r.name} ${r.major}.${r.minor}`
