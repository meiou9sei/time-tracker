// Makes the PNG icons a phone needs (iOS ignores SVG home-screen icons) from a simple icon.svg that is only colored rectangles.
//   node scripts/svg-icons.mjs path/to/icon.svg        -> writes apple-touch-icon.png (180), icon-192.png and icon-512.png next to it
import { readFileSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'

export function parseRects(svg) {
  const view = svg.match(/viewBox="0 0 (\d+) (\d+)"/), size = view ? +view[1] : 100
  const rects = []
  const attr = (s, k) => (s.match(new RegExp(`\\b${k}="([^"]+)"`)) || [])[1]
  // <g fill="..."><rect/></g> groups, then bare <rect fill="..."/> (the background)
  for (const m of svg.matchAll(/<g fill="([^"]+)">\s*<rect([^>]*)\/>\s*<\/g>|<rect([^>]*)\/>/g)) {
    const a = m[2] ?? m[3], fill = m[1] || attr(a, 'fill')
    if (!fill) continue
    rects.push({ x: +(attr(a, 'x') || 0), y: +(attr(a, 'y') || 0), w: +attr(a, 'width'), h: +attr(a, 'height'), r: +(attr(a, 'rx') || 0), fill })
  }
  return { size, rects }
}
const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) }
const inside = (r, x, y) => {                                   // is the point inside this (rounded) rectangle?
  if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) return false
  const cx = Math.min(Math.max(x, r.x + r.r), r.x + r.w - r.r), cy = Math.min(Math.max(y, r.y + r.r), r.y + r.h - r.r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r.r ** 2
}
export function raster({ size, rects }, px) {
  const buf = Buffer.alloc(px * px * 3), S = 3, k = size / px
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const acc = [0, 0, 0]
    for (let sj = 0; sj < S; sj++) for (let si = 0; si < S; si++) {
      const x = (i + (si + .5) / S) * k, y = (j + (sj + .5) / S) * k
      let c = [0, 0, 0]
      for (const r of rects) if (inside(r, x, y)) c = rgb(r.fill)         // later rectangles paint over earlier ones
      acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]
    }
    const o = (j * px + i) * 3; buf[o] = Math.round(acc[0] / S / S); buf[o + 1] = Math.round(acc[1] / S / S); buf[o + 2] = Math.round(acc[2] / S / S)
  }
  return buf
}
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => { const t = Buffer.from(type), len = Buffer.alloc(4), sum = Buffer.alloc(4); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, sum]) }
export function png(rgbBuf, px) {
  const raw = Buffer.alloc((px * 3 + 1) * px)
  for (let j = 0; j < px; j++) rgbBuf.copy(raw, j * (px * 3 + 1) + 1, j * px * 3, (j + 1) * px * 3)
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(px, 0); ihdr.writeUInt32BE(px, 4); ihdr[8] = 8; ihdr[9] = 2     // 8-bit RGB, no transparency (iOS wants a solid square)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

if (process.argv[2]) {
  const file = resolve(process.argv[2]), dir = dirname(file), spec = parseRects(readFileSync(file, 'utf8'))
  for (const [name, px] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) { writeFileSync(resolve(dir, name), png(raster(spec, px), px)); console.log('wrote', resolve(dir, name)) }
}
