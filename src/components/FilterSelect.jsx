// Pick a genre or a single category. value: '' | 'g:3' | 'c:3.1'
export default function FilterSelect({ genres, value, onChange, allLabel = 'All categories', label = 'Show only' }) {
  return (
    <label className="filter-select">
      <span>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {allLabel && <option value="">{allLabel}</option>}
        {genres.map(g => (
          <optgroup key={g.id} label={`${g.id} ${g.name}`}>
            <option value={'g:' + g.id}>All of {g.id} {g.name}</option>
            {g.subs.map(s => <option key={s.id} value={'c:' + s.id}>{s.id} {s.name}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  )
}
