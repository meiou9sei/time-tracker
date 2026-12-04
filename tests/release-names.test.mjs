import { readFileSync } from 'node:fs'
import { NAMES, nameFor } from '../scripts/release-names.mjs'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const root = process.cwd()
const rel = JSON.parse(readFileSync(root + '/src/release.json', 'utf8'))
const log = readFileSync(root + '/CHANGELOG.md', 'utf8')
const heads = [...log.matchAll(/^## Packed [^\n]*$/gm)].map(m => m[0])
ok('names are in alphabetical order with no repeats', NAMES.every((n, i) => !i || n[0] > NAMES[i - 1][0]) && new Set(NAMES).size === NAMES.length)
ok('release 1 is the first name, and the list starts over with II', nameFor(1) === NAMES[0] && nameFor(NAMES.length) === NAMES.at(-1) && nameFor(NAMES.length + 1) === NAMES[0] + ' II' && nameFor(2 * NAMES.length + 1) === NAMES[0] + ' III')
ok('release.json is the number of packed sections in the changelog, with that release\'s name', rel.number === heads.length && rel.name === nameFor(rel.number), `${rel.number} vs ${heads.length}`)
ok('every packed section in the changelog carries its release number and name (newest first)', heads.every((h, i) => h.endsWith(`— Release ${heads.length - i} · ${nameFor(heads.length - i)}`)), heads.find((h, i) => !h.endsWith(`— Release ${heads.length - i} · ${nameFor(heads.length - i)}`)))
process.exit(fails ? 1 : 0)
