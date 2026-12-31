// Is a cell (its on-screen rect) out of sight inside its scroll box (and the window)? `pinX` / `pinY` are the sticky date columns /
// header row that cover the box's left and top edge. Used to let the editor you're typing in float on screen instead of scrolling back.
export function outOfView(cell, box, vh, vw, pinX = 96, pinY = 28) {
  const cx = (cell.left + cell.right) / 2, cy = (cell.top + cell.bottom) / 2
  const left = Math.max(box.left + pinX, 0), right = Math.min(box.right, vw)
  const top = Math.max(box.top + pinY, 0), bottom = Math.min(box.bottom, vh)
  return cx < left || cx > right || cy < top || cy > bottom
}
