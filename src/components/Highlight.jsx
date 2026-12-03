// Text with the search words marked.
export default function Highlight({ text, tokens }) {
  if (!tokens?.length) return text
  const re = new RegExp(`(${tokens.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig')
  return String(text).split(re).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))
}
