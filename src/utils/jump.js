// Ctrl/⌘ + arrow, the way Google Sheets does it. `filled(r, c)` says whether a cell has something in it.
//  - on a filled cell with a filled neighbor: go to the last filled cell of that run
//  - otherwise: go to the next filled cell that way (or the very end of the grid if there isn't one)
export function jumpTarget(filled, r, c, dr, dc, NR, NC) {
  const inside = (a, b) => a >= 0 && a < NR && b >= 0 && b < NC
  const nr = r + dr, nc = c + dc
  if (!inside(nr, nc)) return [r, c]
  if (filled(r, c) && filled(nr, nc)) {
    let cr = nr, cc = nc
    while (inside(cr + dr, cc + dc) && filled(cr + dr, cc + dc)) { cr += dr; cc += dc }
    return [cr, cc]
  }
  let cr = nr, cc = nc
  while (!filled(cr, cc) && inside(cr + dr, cc + dc)) { cr += dr; cc += dc }
  return [cr, cc]
}
