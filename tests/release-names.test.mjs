import { readFileSync } from 'node:fs'
import { NAMES, nameFor, labelOf } from '../scripts/release-names.mjs'
import { parseChangelog } from '../scripts/changelog-parse.mjs'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const root = process.cwd()
const rel = JSON.parse(readFileSync(root + '/src/release.json', 'utf8'))
const log = readFileSync(root + '/CHANGELOG.md', 'utf8')
const packed = parseChangelog(log)
ok('the first major is Dawn, names have no repeats', nameFor(1) === 'Dawn' && new Set(NAMES).size === NAMES.length)
ok('after the last name the list starts over with II, III', nameFor(NAMES.length) === NAMES.at(-1) && nameFor(NAMES.length + 1) === 'Dawn II' && nameFor(2 * NAMES.length + 1) === 'Dawn III')
ok('a release reads like "Dawn 1.7"', labelOf({ name: 'Dawn', major: 1, minor: 7 }) === 'Dawn 1.7')
ok('release.json is the newest packed section in the changelog', packed.length > 0 && packed[0].major === rel.major && packed[0].minor === rel.minor && packed[0].name === rel.name && rel.name === nameFor(rel.major), JSON.stringify(rel) + ' vs ' + packed[0]?.version)
ok('every packed section has a name and a version, newest first with no gaps within a major', packed.length === (log.match(/^## Packed /gm) || []).length && packed.every((r, i) => !i || (r.major === packed[i - 1].major ? r.minor === packed[i - 1].minor - 1 : r.major === packed[i - 1].major - 1)))
ok('the first release was 1.0 (the old "Release 1")', packed.at(-1).version === '1.0' && packed.length === rel.minor + 1)
process.exit(fails ? 1 : 0)
