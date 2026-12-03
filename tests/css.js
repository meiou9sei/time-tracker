// All of the app's CSS as one string, in the same order the app loads it (src/styles/index.js). Tests that inspect styles use this.
// The runner starts tests with the project root as the working directory.
import fs from 'node:fs'
import path from 'node:path'
const dir = path.join(process.cwd(), 'src', 'styles')
export function allCss() {
  const order = [...fs.readFileSync(path.join(dir, 'index.js'), 'utf8').matchAll(/import '\.\/([^']+\.css)'/g)].map(m => m[1])
  return order.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n')
}
