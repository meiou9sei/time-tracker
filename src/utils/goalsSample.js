// A made-up "Sunday January 24" for previewing the Goals page: your checklists with some things ticked, and pretend days to fill the
// table. Nothing here is saved or shared; it only exists while the preview is on.
import { dateRange } from './time.js'
import { emptyDay } from './storage.js'

export const SAMPLE_AS_OF = '2027-01-24'
const list = (id, name, items, due = '', ticked = []) => ({ id, name, due, items: items.map((text, i) => ({ text, done: ticked.includes(i) })) })

// Made-up, generic goals (nothing from anyone's real list).
const SAMPLE_GOALS = [
  list('s-fit', 'Fitness', ['Run a 10K', 'Do 10 pull-ups', 'Try a climbing gym', 'Stretch every morning for a month'], '', [2]),
  list('s-lang', 'Languages', ['French: finish the A2 course', 'Korean: learn the alphabet', 'Italian: order a whole meal in Italian', 'Portuguese: watch a film without subtitles'], '2027-06-30', [1]),
  list('s-cook', 'Cooking', ['Bake sourdough', 'Learn five weeknight dinners', 'Host a dinner party'], '', [0]),
  list('s-trips', 'Trips', ['Lisbon in the spring', 'A weekend in Montreal', 'Visit grandparents'], '2027-04-15'),
  list('s-money', 'Money', ['Build a three-month emergency fund', 'Set up automatic savings', 'Cancel unused subscriptions'], '', [2]),
  list('s-home', 'Home & life', ['Declutter the closet', 'Repaint the bedroom', 'Learn to repot a plant', 'Call a friend every Sunday'], '', [0, 2]),
  list('s-side', 'Side project', ['Ship a first version', 'Write three blog posts', 'Get five people to try it'], '2027-03-31', [0]),
]

export function sampleData() {
  const goals = SAMPLE_GOALS
  const yn = (id, name) => ({ id, name, type: 'yesno', where: 'goals' })
  const fields = [yn('run', 'Went for a run'), yn('stretch', 'Stretched'), yn('journal', 'Journaled'), yn('cook', 'Cooked at home'), yn('call', 'Called a friend'),
    { id: 'french', name: 'French minutes', type: 'number', where: 'goals' }, { id: 'pages', name: 'Pages read', type: 'number', where: 'goals' },
    { id: 'writing', name: 'Words written', type: 'number', where: 'goals' }]
  const days = {}
  const day = d => (days[d] ||= emptyDay())
  const dates = dateRange('2027-01-04', SAMPLE_AS_OF)
  dates.forEach((d, i) => {
    if (i % 7 !== 3 && i % 7 !== 6) day(d).run = 'y'
    day(d).stretch = ['2027-01-09', '2027-01-14', '2027-01-20'].includes(d) ? 'n' : 'y'
    if (!['2027-01-10', '2027-01-22', '2027-01-23'].includes(d)) day(d).journal = 'y'
    day(d).french = String([15, 20, 0, 15, 10, 25, 20][i % 7])
    day(d).pages = String([12, 0, 20, 8, 15, 0, 25][i % 7] + (i % 3 === 0 ? 5 : 0))
    if (i < 18) day(d).writing = String(150 + (i % 4) * 100)
  })
  for (const d of ['2027-01-09', '2027-01-16', '2027-01-23', '2027-01-10', '2027-01-17']) day(d).cook = 'y'
  for (const d of ['2027-01-10', '2027-01-17', '2027-01-24']) day(d).call = 'y'
  const targets = [
    { id: 'french', name: 'French minutes', field: 'french', mode: 'sum', unit: 'minutes', start: '2027-01-04', end: '2027-03-31', target: 1500 },
    { id: 'pages', name: 'Pages read', field: 'pages', mode: 'sum', unit: 'pages', start: '2027-01-04', end: '2027-03-31', target: 1200 },
    { id: 'writing', name: 'Words written', field: 'writing', mode: 'sum', unit: 'words', start: '2027-01-04', end: '2027-02-15', target: 6000 },
    { id: 'run', name: 'Went for a run', field: 'run', mode: 'count', unit: 'days', start: '2027-01-04', end: '2027-02-28', target: 40 },
    { id: 'call', name: 'Called a friend', field: 'call', mode: 'count', unit: 'calls', start: '2027-01-04', end: '2027-02-28', target: 8 },
  ]
  return { goals, fields, days, targets }
}
