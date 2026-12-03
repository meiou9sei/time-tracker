// A "category filter" is a string: '' (everything), 'g:3' (a whole genre) or 'c:3.1' (one category).
export function makeMatcher(filter, lookup) {
  if (!filter) return null
  const v = filter.slice(2)
  return filter[0] === 'g' ? id => lookup[id]?.genreId === v : id => id === v
}
export function filterLabel(filter, genres) {
  if (!filter) return 'everything'
  const v = filter.slice(2)
  if (filter[0] === 'g') { const g = genres.find(x => x.id === v); return g ? `${g.id} ${g.name}` : v }
  for (const g of genres) { const s = g.subs.find(x => x.id === v); if (s) return `${s.id} ${s.name}` }
  return v
}
// The color that stands for the filter (a genre's own color, or a category's shade).
export function filterColor(filter, genres, lookup) {
  if (!filter) return '#7c9cff'
  const v = filter.slice(2)
  return filter[0] === 'g' ? (genres.find(g => g.id === v)?.color || '#7c9cff') : (lookup[v]?.color || '#7c9cff')
}
