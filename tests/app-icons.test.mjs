import { readFileSync, existsSync } from 'node:fs'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const root = process.cwd()
const html = readFileSync(root + '/index.html', 'utf8')
const man = JSON.parse(readFileSync(root + '/public/manifest.webmanifest', 'utf8'))
const isPng = f => { const b = readFileSync(root + '/public/' + f); return b.subarray(1, 4).toString() === 'PNG' }
const dims = f => { const b = readFileSync(root + '/public/' + f); return [b.readUInt32BE(16), b.readUInt32BE(20)] }
ok('the page links a home-screen icon (iOS ignores SVG), and it is a 180x180 PNG', /rel="apple-touch-icon" href="%BASE_URL%apple-touch-icon.png"/.test(html) && isPng('apple-touch-icon.png') && dims('apple-touch-icon.png').join() === '180,180')
ok('the manifest makes it open as an app (standalone) with 192 and 512 PNG icons that exist', man.display === 'standalone' && ['192x192', '512x512'].every(s => man.icons.some(i => i.sizes === s && i.type === 'image/png' && existsSync(root + '/public/' + i.src) && isPng(i.src))))
ok('iOS web-app tags are present (capable + title)', /apple-mobile-web-app-capable" content="yes"/.test(html) && /apple-mobile-web-app-title" content="Time Tracker"/.test(html))
process.exit(fails ? 1 : 0)
