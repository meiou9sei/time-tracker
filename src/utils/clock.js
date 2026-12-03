// A clock for stamping edits that can't be fooled by a device whose real clock is wrong ("hybrid logical clock").
// next() returns a time that is always greater than every stamp this device has made or *seen from another device*,
// so an edit made after you've synced someone else's change always counts as newer, even if your clock runs slow.
export function createClock({ now = () => Date.now(), load = () => 0, save = () => {} } = {}) {
  let last = load() || 0
  return {
    next() { last = Math.max(now(), last + 1); save(last); return last },
    observe(ts) { if (ts > last) { last = ts; save(last) } },
    get last() { return last },
  }
}
