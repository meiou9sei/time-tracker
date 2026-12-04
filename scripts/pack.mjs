// Work Mac: `npm run pack` -> makes ../time-tracker.zip to carry to the other Mac.
// - fixes the lockfile's private-mirror links first
// - leaves out node_modules, dist and .git
// - turns the "Unreleased" part of CHANGELOG.md into a suggested git commit message (saved as .commit-msg,
//   which `npm run release` uses when you don't type one) and rolls it into a "Packed <date>" section
import { execSync } from 'node:child_process'
import { basename, dirname, resolve } from 'node:path'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { nameFor } from './release-names.mjs'

const root = resolve(new URL('..', import.meta.url).pathname)
const parent = dirname(root), name = basename(root)
execSync('node scripts/fix-lockfile.mjs', { cwd: root, stdio: 'inherit' })

// ---- changelog -> commit message
const logPath = resolve(root, 'CHANGELOG.md')
let log = readFileSync(logPath, 'utf8')
const bullets = block => block.split('\n').filter(l => l.startsWith('- '))
// An optional line "Subject: ..." in a changelog section becomes the commit's first line (otherwise it's the first bullet).
const subjectOf = block => (block.split('\n').find(l => /^Subject:/i.test(l)) || '').replace(/^Subject:\s*/i, '').trim()
const unreleased = log.match(/## Unreleased\n([\s\S]*?)(?=\n## |$)/)
let entries = unreleased ? bullets(unreleased[1]) : []
let subjectLine = unreleased ? subjectOf(unreleased[1]) : ''
const releasePath = resolve(root, 'src/release.json')
let release = JSON.parse(readFileSync(releasePath, 'utf8'))
let fresh = entries.length > 0
if (fresh) {
  const stamp = new Date().toLocaleString('sv-SE').slice(0, 16)
  release = { number: release.number + 1, name: nameFor(release.number + 1) }       // every pack with new changes is the next release
  writeFileSync(releasePath, JSON.stringify(release) + '\n')
  log = log.replace(/## Unreleased\n[\s\S]*?(?=\n## |$)/, `## Unreleased\n\n(nothing yet)\n\n## Packed ${stamp} — Release ${release.number} · ${release.name}\n\n${subjectLine ? `Subject: ${subjectLine}\n\n` : ''}${entries.join('\n')}\n`)
  writeFileSync(logPath, log)
} else {                                               // nothing new since the last pack: reuse the most recent packed entries
  const last = log.match(/## Packed [^\n]*\n([\s\S]*?)(?=\n## |$)/)
  entries = last ? bullets(last[1]) : []
  subjectLine = last ? subjectOf(last[1]) : ''
}
const clean = e => e.replace(/^- /, '')
let subject = subjectLine || (entries.length ? clean(entries[0]) : 'Update')
if (subject.length > 72) subject = subject.slice(0, 69).replace(/\s+\S*$/, '') + '…'
if (!subjectLine && entries.length > 1) subject += ` (+${entries.length - 1} more)`
subject = `${release.name} · ${subject}`
const message = entries.length > 1 ? `${subject}\n\n${entries.join('\n')}\n` : `${subject}\n`
writeFileSync(resolve(root, '.commit-msg'), message)

// ---- zip
execSync(`rm -f time-tracker.zip && zip -rq time-tracker.zip "${name}" -x "*/node_modules/*" "*/dist/*" "*/.git/*" "*.DS_Store"`, { cwd: parent, stdio: 'inherit' })
const kb = Math.round(statSync(resolve(parent, 'time-tracker.zip')).size / 1024)
console.log(`\nCreated ${resolve(parent, 'time-tracker.zip')} (${kb} KB)`)
console.log(`\nRelease ${release.number} · ${release.name}`)
console.log(fresh ? '\nCommit message for this zip (also saved in the zip as .commit-msg):' : '\nNothing new since the last pack. Reusing the last commit message:')
console.log('────────────────────────────────────────\n' + message + '────────────────────────────────────────')
console.log(`Send the zip to the other Mac, then there:\n  unzip -o time-tracker.zip -d ~/Code && cd ~/Code/${name} && npm run release\n(or  npm run release -- "your own message"  to override it)`)
