import { useEffect, useLayoutEffect, useState } from 'react'

// Width of an element, kept in sync as it resizes (charts draw in real pixels).
// Use as:  const [ref, width] = useWidth()  …  <div ref={ref}>
// `ref` is a callback ref, so it works even when the element isn't on screen yet (e.g. a chart that only
// appears once there is data) and starts measuring as soon as the element shows up.
export function useWidth() {
  const [el, setEl] = useState(null)
  const [w, setW] = useState(600)
  useLayoutEffect(() => {
    if (!el) return
    setW(el.clientWidth || 600)
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, w]
}

// A Date that refreshes every `ms` (drives the "now" cell).
export function useNow(ms = 15000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), ms); return () => clearInterval(id) }, [ms])
  return now
}

export const niceStep = raw => {
  const p = Math.pow(10, Math.floor(Math.log10(raw || 1)))
  const f = raw / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p
}
