// Turns the "Packed" sections of CHANGELOG.md into src/changelog.json, which the app lists in Settings → Changelog.
// `npm run pack` runs this. Run it by hand with `node scripts/build-changelog.mjs`.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseChangelog } from './changelog-parse.mjs'

const root = resolve(new URL('..', import.meta.url).pathname)
const rel = parseChangelog(readFileSync(resolve(root, 'CHANGELOG.md'), 'utf8'))
writeFileSync(resolve(root, 'src/changelog.json'), JSON.stringify(rel, null, 1) + '\n')
console.log(`changelog.json: ${rel.length} releases`)
