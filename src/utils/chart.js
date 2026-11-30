import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// Width of an element, kept in sync as it resizes (charts draw in real pixels).
export function useWidth() {
  const ref = useRef()
  const [w, setW] = useState(600)
  useLayoutEffect(() => {
    const el = ref.current
    setW(el.clientWidth)
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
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
