import { JSDOM } from 'jsdom'
// Fixed clock (15 Dec 2026, 14:10) so the suites don't depend on the day they're run (e.g. the 1st of a month, or midnight).
const RealDate = Date
const FIXED_NOW = new RealDate(2026, 11, 15, 14, 10, 0).getTime()
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(FIXED_NOW) } static now() { return FIXED_NOW } }
export const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost:5173/time-tracker/', pretendToBeVisual: true })
export const w = dom.window
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  try { globalThis[k] = w[k] } catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }) }
}
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true })
globalThis.matchMedia = w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe(el) { this.cb([{ contentRect: { width: 800 } }]) } disconnect() {} }
globalThis.IS_REACT_ACT_ENVIRONMENT = true
w.Element.prototype.scrollIntoView = function () {}
w.HTMLCanvasElement.prototype.getContext = () => new Proxy({ measureText: () => ({ width: 5 }) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: () => true })
setTimeout(() => { console.log('WATCHDOG: test run took over 45s'); process.exit(3) }, 45000)
export const errors = []
w.addEventListener('error', e => errors.push(e.error?.message || e.message))
const origErr = console.error; console.error = (...a) => { const m = String(a[0]); if (/Warning:|act\(/.test(m)) return; origErr(...a) }

