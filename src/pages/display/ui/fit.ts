/* The audience screen must fit any projector or TV without scrolling: these shrink text until everything fits. */

/** Long questions on small screens: shrink the question's text step by step until nothing spills. */
export function fitQuestion(root: HTMLElement) {
  const box = root.querySelector<HTMLElement>('.d-q')
  if (!box) return
  // Sum the children's layout heights (offsetHeight ignores the entrance animations' transforms).
  const gap = parseFloat(getComputedStyle(box).rowGap) || 0
  const needed = () => {
    const kids = Array.from(box.children as HTMLCollectionOf<HTMLElement>).filter((el) => getComputedStyle(el).position !== 'absolute')
    return kids.reduce((sum, el) => sum + el.offsetHeight, 0) + gap * Math.max(0, kids.length - 1)
  }
  let k = 1
  box.style.setProperty('--k', String(k))
  while (needed() > box.clientHeight + 1 && k > 0.5) {
    k = Math.round((k - 0.05) * 100) / 100
    box.style.setProperty('--k', String(k))
  }
}

/* Size both team columns of the 2-team rows to the longest name on the board (capped by the room left), in em so they
   scale with the font. Teams and score then sit together at the end of each row, aligned down the board. */
function alignResultColumns(list: HTMLElement) {
  list.style.removeProperty('--wa')
  list.style.removeProperty('--wb')
  const rows = list.querySelectorAll<HTMLElement>('.r-row:not(.r-row--multi)')
  if (!rows.length) return
  const fontPx = parseFloat(getComputedStyle(list).fontSize) || 16
  const cs = getComputedStyle(rows[0])
  const gap = parseFloat(cs.columnGap) || 0
  let wa = 0
  let wb = 0
  let fixed = 0 // widest pill + widest score box
  // Measure each name on one line; the 2-line clamp box under-reports its width.
  list.classList.add('is-measuring')
  rows.forEach((row) => {
    wa = Math.max(wa, row.querySelector('.r-row__team--a .r-row__name')!.getBoundingClientRect().width)
    wb = Math.max(wb, row.querySelector('.r-row__team--b .r-row__name')!.getBoundingClientRect().width)
    fixed = Math.max(fixed, row.querySelector<HTMLElement>('.r-row__match')!.offsetWidth + row.querySelector<HTMLElement>('.r-row__score')!.offsetWidth)
  })
  list.classList.remove('is-measuring')
  const room = rows[0].clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - fixed - gap * 5
  if (wa + wb > room && room > 0) {
    // Not enough room: shrink both columns in proportion; long names then wrap to 2 lines.
    const k = room / (wa + wb)
    wa *= k
    wb *= k
  }
  list.style.setProperty('--wa', `${(Math.ceil(wa) / fontPx).toFixed(3)}em`)
  list.style.setProperty('--wb', `${(Math.ceil(wb) / fontPx).toFixed(3)}em`)
}

/** Many results (or long names that wrap): shrink the board's text until every row fits on screen. */
export function fitResults(root: HTMLElement) {
  const list = root.querySelector<HTMLElement>('.r-list')
  if (!list) return
  let size = parseFloat(list.dataset.size ?? '3')
  list.style.fontSize = `calc(${size} * var(--u))`
  alignResultColumns(list)
  for (let i = 0; i < 30 && list.scrollHeight > list.clientHeight + 1 && size > 0.8; i++) {
    size *= 0.94
    list.style.fontSize = `calc(${size.toFixed(3)} * var(--u))`
  }
}

/** Lists of 3–4 teams that wrap: hide a "·" left at a line break. */
export function hideWrapSeps(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.r-row__sep, .d-win__score--multi > i').forEach((sep) => {
    const a = sep.previousElementSibling as HTMLElement | null
    const b = sep.nextElementSibling as HTMLElement | null
    sep.classList.toggle('is-wrap', !!(a && b) && a.offsetHeight > 0 && b.offsetTop >= a.offsetTop + a.offsetHeight - 1)
  })
}

export function refit(root: HTMLElement) {
  fitQuestion(root)
  fitResults(root)
  hideWrapSeps(root)
}
