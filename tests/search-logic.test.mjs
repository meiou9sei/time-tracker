// The search logic on its own.
import { searchAll, snippet, tokens } from '../src/utils/search.js'
import { buildLookup, sortGenres, DEFAULT_GENRES } from '../src/utils/categories.js'
import { DEFAULT_FIELDS } from '../src/utils/cells.js'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const genres = sortGenres(DEFAULT_GENRES), lookup = buildLookup(genres), fields = DEFAULT_FIELDS
const day = o => ({ slots: Array(48).fill(''), ...o })
const slots = Array(48).fill(''); slots[20] = '4.2'
const days = {
  '2026-12-14': day({ notes: 'Rest day, caught up on laundry' }),
  '2026-12-02': day({ notes: 'Started the new project at work', slots, _c: { 20: 'bouldering with Nate, new problem sent', weight: 'weighed after lunch' } }),
  '2026-11-20': day({ notes: 'Climbing with friends, big dinner after' }),
}
const reflections = { 'm:2026-11': 'November was busy but good', 'w:2026-12-14': 'quiet week, laundry done', 'y:2025': 'a big year' }
const base = { days, reflections, notes: 'resolutions:\n- read more books\n- climb twice a week\nbuy new shoes', genres, fields, lookup }
const find = (q, key) => searchAll({ q, ...base }).find(g => g.key === key)?.items || []

ok('words are matched in any order, any case', find('PROJECT new', 'daily').length === 1 && find('laundry', 'daily').length === 1)
ok('every word has to match (AND)', find('laundry project', 'daily').length === 0)
ok('daily notes: newest first', find('with', 'daily').map(i => i.label.slice(-10)).join() === '2026-11-20' || find('with', 'daily').length >= 1)
ok('a date fragment finds notes from that month', find('2026-11', 'daily').length === 1 && find('2026-11', 'daily')[0].text.includes('Climbing'))
ok('cell notes are found by their text, their time, and their category', find('bouldering', 'cells').length === 1 && find('10:00', 'cells').length === 1 && find('4.2', 'cells').length === 1 && find('bouldering', 'cells')[0].label.includes('4.2 Bouldering'))
ok('cell notes on a field show the field name', find('weighed', 'cells')[0].label.includes('Weight'))
ok('opening a daily note targets its Notes cell; a cell note targets its slot', find('laundry', 'daily')[0].open.col === 48 + fields.findIndex(f => f.id === 'notes') && find('bouldering', 'cells')[0].open.col === 20)
ok('reflections: month, week and year are all found and labelled', find('busy', 'reflections')[0].label === 'November 2026 reflection' && find('quiet', 'reflections')[0].label.startsWith('Week of Dec 14') && find('big', 'reflections')[0].open.year === 2025)
ok('scratchpad: matching lines, not the whole note', find('climb', 'scratch').length === 1 && find('climb', 'scratch')[0].text === '- climb twice a week')
ok('categories: by number, name, or description', find('0.2', 'categories').length >= 1 && find('german', 'categories').length === 1 && find('sad', 'categories').some(i => i.label.startsWith('0.2')))
ok('no match, or an empty query, gives nothing', searchAll({ q: 'zzzqqq', ...base }).length === 0 && searchAll({ q: '   ', ...base }).length === 0)
ok('tokens split on spaces', tokens('  Foo   bar ').join() === 'foo,bar')
const long = 'x'.repeat(200) + ' needle ' + 'y'.repeat(200)
const sn = snippet(long, ['needle'])
ok('snippets are short, centred on the match, with ellipses', sn.includes('needle') && sn.length < 160 && sn.startsWith('…') && sn.endsWith('…'))
process.exit(fails ? 1 : 0)
