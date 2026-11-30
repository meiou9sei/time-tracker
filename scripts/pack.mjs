// Work Mac: `npm run pack` -> makes ../time-tracker.zip to carry to the other Mac.
// Fixes the lockfile's private-mirror links first, and leaves out node_modules, dist and .git.
import { execSync } from 'node:child_process'
import { basename, dirname, resolve } from 'node:path'
import { statSync } from 'node:fs'

const root = resolve(new URL('..', import.meta.url).pathname)
const parent = dirname(root), name = basename(root)
execSync('node scripts/fix-lockfile.mjs', { cwd: root, stdio: 'inherit' })
execSync(`rm -f time-tracker.zip && zip -rq time-tracker.zip "${name}" -x "*/node_modules/*" "*/dist/*" "*/.git/*" "*.DS_Store"`, { cwd: parent, stdio: 'inherit' })
const kb = Math.round(statSync(resolve(parent, 'time-tracker.zip')).size / 1024)
console.log(`\nCreated ${resolve(parent, 'time-tracker.zip')} (${kb} KB)\nSend it to the other Mac, then there:  unzip -o time-tracker.zip -d ~/Code && cd ~/Code/${name} && npm run release -- "what changed"`)
