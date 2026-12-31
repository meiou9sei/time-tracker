// Generic made-up checklists used to seed the Goals tests (the app itself starts with none).
const list = (id, name, items, due = '') => ({ id, name, due, items: items.map(text => ({ text, done: false })) })
export const FIXTURE_GOALS = [
  list('health', 'Health', ['Run a 10K', 'Do 10 pull-ups', 'Stretch daily']),
  list('video', 'Projects', ['Ship version one', 'Write three posts']),
  list('langs', 'Languages', ['French: finish the A2 course', 'Korean: learn the alphabet']),
  list('b2', 'Exam', ['Pass the exam'], '2027-05-07'),
  list('trips-big', 'Big trips (3)', ['Lisbon', 'Kyoto', 'Cape Town']),
  list('trips-small', 'Small trips (5)', ['Montreal', 'Seattle', 'Austin']),
  list('misc', 'Life', ['Make a budget', 'Declutter the closet']),
  list('fl-videos', 'Errands', ['One', 'Two', 'Three', 'Four', 'Five'], '2027-01-05'),
]
