// Pen strokes → the outline of the ink. The script is drawn with a round pen (glyph.ts), but a
// font wants filled shapes. A stroke becomes one closed contour with round ends, a closed stroke
// an outer and an inner contour, a dot a circle. Contours run clockwise around ink (y pointing
// up), which is the TrueType convention, and curves are quadratic.

export interface Pt {
  x: number
  y: number
  on: boolean // on the outline; otherwise the control point of a curve
}
export type Contour = Pt[]
export type V = [number, number]

interface Node {
  p: V // a point of the pen's path
  t: V // the direction of travel there (length 1)
}

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]]
const along = (p: V, d: V, k: number): V => [p[0] + d[0] * k, p[1] + d[1] * k]
const size = (v: V) => Math.hypot(v[0], v[1])
const unit = (v: V): V => [v[0] / size(v), v[1] / size(v)]
const cross = (a: V, b: V) => a[0] * b[1] - a[1] * b[0]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1]
const left = (t: V): V => [-t[1], t[0]]
const angle = (v: V) => Math.atan2(v[1], v[0])
const pt = (p: V, on = true): Pt => ({ x: p[0], y: p[1], on })

const line = (a: V, b: V): Node[] => [a, b].map((p) => ({ p, t: unit(sub(b, a)) }))

const STEPS = 8 // pieces per cubic curve; each becomes one quadratic curve on either edge
function cubic(a: V, c1: V, c2: V, b: V): Node[] {
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS
    const u = 1 - t
    const at = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * b[k]
    const go = (k: 0 | 1) => u * u * (c1[k] - a[k]) + 2 * u * t * (c2[k] - c1[k]) + t * t * (b[k] - c2[k])
    return { p: [at(0), at(1)], t: unit([go(0), go(1)]) }
  })
}

// A circular arc that starts at angle `from` and turns by `turn` (clockwise when negative),
// added to `out` without its first point.
function arc(out: Pt[], c: V, r: number, from: number, turn: number) {
  const n = Math.ceil(Math.abs(turn) / (Math.PI / 4) - 1e-9)
  const reach = r / Math.cos(turn / n / 2)
  for (let k = 1; k <= n; k++) {
    const [mid, end] = [from + (turn * (k - 0.5)) / n, from + (turn * k) / n]
    out.push(pt([c[0] + reach * Math.cos(mid), c[1] + reach * Math.sin(mid)], false), pt([c[0] + r * Math.cos(end), c[1] + r * Math.sin(end)]))
  }
}

// One edge of a stroke of half-width w, in the direction of travel: side 1 is the left edge, −1 the right.
function edge(segs: Node[][], closed: boolean, w: number, side: number): Pt[] {
  const shift = (n: Node): V => along(n.p, left(n.t), side * w)
  const out: Pt[] = closed ? [] : [pt(shift(segs[0][0]))]
  segs.forEach((nodes, i) => {
    const last = nodes[nodes.length - 1]
    const next = closed || i < segs.length - 1 ? segs[(i + 1) % segs.length][0] : last
    const turn = Math.atan2(cross(last.t, next.t), dot(last.t, next.t)) // > 0: the path turns left here
    for (let k = 1; k < nodes.length; k++) {
      const [a, b] = [nodes[k - 1], nodes[k]]
      const gap = sub(shift(b), shift(a))
      const reach = cross(gap, b.t) / cross(a.t, b.t) // on a curve: to where the tangents at a and b meet
      if (reach > 0 && reach < size(gap)) out.push(pt(along(shift(a), a.t, reach), false))
      // On the inside of a corner the edges of the two strokes meet in one point…
      if (b === last && side * turn > 1e-6) out.push(pt(along(b.p, left([b.t[0] + next.t[0], b.t[1] + next.t[1]]), (side * w) / (1 + dot(b.t, next.t)))))
      else out.push(pt(shift(b)))
    }
    // …and on the outside a round join connects them.
    if (side * turn < -1e-6) arc(out, last.p, w, angle(left(last.t)) + (side < 0 ? Math.PI : 0), turn)
  })
  return out
}

function stroke(segs: Node[][], closed: boolean, w: number): Contour[] {
  const l = edge(segs, closed, w, 1)
  const r = edge(segs, closed, w, -1).reverse()
  if (closed) {
    l.unshift(l.pop()!) // start on the outline, not on a control point
    return [l, r]
  }
  const first = segs[0][0]
  const last = segs[segs.length - 1].at(-1)!
  const out = [...l]
  arc(out, last.p, w, angle(left(last.t)), -Math.PI) // the round end; it arrives where r starts
  out.push(...r.slice(1))
  arc(out, first.p, w, angle(left(first.t)) + Math.PI, -Math.PI) // the round start; it arrives where l starts
  out.pop()
  return [out]
}

// The ink of an SVG path (M, L, C and Z, as glyph.ts writes them) drawn with a round pen of
// half-width w, and of dots with the radii given. `place` puts each point where it belongs in the font.
export function outline(d: string, dots: [x: number, y: number, r: number][], w: number, place: (p: V) => V): Contour[] {
  const out: Contour[] = []
  for (const [path] of d.matchAll(/M[^M]*/g)) {
    const segs: Node[][] = []
    let closed = false
    let start: V = [0, 0]
    let at = start
    for (const [, cmd, rest] of path.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
      const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number)
      const p = (i: number) => place([n[i * 2], n[i * 2 + 1]])
      if (cmd === 'M') start = p(0)
      else if (cmd === 'L') segs.push(line(at, p(0)))
      else if (cmd === 'C') segs.push(cubic(at, p(0), p(1), p(2)))
      else if (size(sub(start, at)) > 1e-6) segs.push(line(at, start))
      if (cmd === 'Z') closed = true
      else at = p(n.length / 2 - 1)
    }
    out.push(...stroke(segs, closed, w))
  }
  for (const [x, y, r] of dots) {
    const ring: Pt[] = []
    arc(ring, place([x, y]), r, 0, -2 * Math.PI)
    ring.unshift(ring.pop()!)
    out.push(ring)
  }
  return out
}
