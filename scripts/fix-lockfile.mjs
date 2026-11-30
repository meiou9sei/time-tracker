// package-lock.json records where each package was downloaded from. On a work machine that can be a private
// mirror (e.g. npm.apple.com), which other machines can't reach. This rewrites those links to the public npm
// registry (same files, same integrity hashes) and checks the result. Run it before committing or sharing:
//   npm run lockfix
import { readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../package-lock.json', import.meta.url)
const lock = JSON.parse(readFileSync(file, 'utf8'))
const PUBLIC = 'https://registry.npmjs.org/'
let fixed = 0, bad = []

for (const [path, pkg] of Object.entries(lock.packages || {})) {
  if (!pkg.resolved || !/^https?:/.test(pkg.resolved)) continue
  const name = path.split('node_modules/').pop()
  const file_ = name.split('/').pop()
  const want = `${PUBLIC}${name}/-/${file_}-${pkg.version}.tgz`      // the public registry's standard tarball address
  if (pkg.resolved !== want) {
    const u = new URL(pkg.resolved)
    const looksPrivate = u.host !== 'registry.npmjs.org'
    if (looksPrivate || /\/~\//.test(pkg.resolved)) { pkg.resolved = want; fixed++ }
    else bad.push(path)
  }
}
writeFileSync(file, JSON.stringify(lock, null, 2) + '\n')
const hosts = new Set(Object.values(lock.packages).filter(p => p.resolved).map(p => new URL(p.resolved).host))
console.log(`rewrote ${fixed} link(s); hosts now: ${[...hosts].join(', ') || '(none)'}`)
if (bad.length) { console.log('left alone (unexpected form):', bad.join(', ')); process.exitCode = 1 }
