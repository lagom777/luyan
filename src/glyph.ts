// The Luyan script. One block is one syllable. Read a block from top to bottom: the first sound,
// the vowel mark and, if there is one, the final sound, which is the same letter turned upside down. Three rules make the sixteen letters:
//   a voiced sound is its partner plus a dot      (p→b, t→d, k→g, c→j)
//   a nose sound is its partner closed off        (p→m, t→n, k→ng)
//   y and w are the vowel marks of i and u, grown (a stroke, a ring)
// Vowel marks: a is a bar, i one stroke, e two strokes, u one dot, o two dots. They are drawn as
// large as the letters: at the size of running text they are what the eye loses first.

import type { Syl } from './phonology.ts'

export const CELL = { w: 108, h: 160 }
// A block is three bands, [top, height]: first sound, vowel, final sound.
export const BAND: Record<'o' | 'v' | 'c', [number, number]> = { o: [0, 53], v: [53, 54], c: [107, 53] }
export const STROKE = 10
const [DOT, VOICE] = [14, 8] // radius of a vowel's dot, and of the dot in a voiced letter
const BOX = { x: 8, w: 92, top: 8, h: 36, bottom: 116 }

const ARCH = 'M.08,1 L.08,.5 C.08,-.15 .92,-.15 .92,.5 L.92,1'
const CARET = 'M.06,1 L.5,.03 L.94,1'
const WEDGE = 'M.9,.02 L.12,.5 L.9,.98'
const CROSS = 'M.1,.04 L.9,.96 M.9,.04 L.1,.96'
const RING = 'M.5,.04 C.677,.04 .82,.246 .82,.5 C.82,.754 .677,.96 .5,.96 C.323,.96 .18,.754 .18,.5 C.18,.246 .323,.04 .5,.04 Z'

// Each letter is drawn in a unit box (x right, y down).
export const LETTERS: Record<string, { d: string; dot?: [number, number] }> = {
  p: { d: ARCH }, b: { d: ARCH, dot: [0.5, 0.62] }, m: { d: ARCH + ' Z' },
  t: { d: CARET }, d: { d: CARET, dot: [0.5, 0.72] }, n: { d: CARET + ' Z' },
  k: { d: WEDGE }, g: { d: WEDGE, dot: [0.76, 0.5] }, ng: { d: WEDGE + ' Z' },
  c: { d: CROSS }, j: { d: CROSS, dot: [0.5, 0.04] },
  s: { d: 'M.1,.28 L.9,.28 M.1,.72 L.9,.72' },
  h: { d: 'M.05,.62 C.22,.02 .4,.12 .5,.5 C.6,.88 .78,.98 .95,.38' },
  l: { d: 'M.12,.97 L.88,.03' },
  w: { d: RING },
  y: { d: 'M.5,.02 L.5,.98' },
}

// Vowel marks sit in the band between the two letters (cell coordinates).
type Dot = [x: number, y: number, r: number]
export const VOWEL_MARKS: Record<string, { d?: string; dots?: Dot[] }> = {
  a: { d: 'M10.8,80 L97.2,80' },
  i: { d: 'M54,62 L54,98' },
  e: { d: 'M25.5,62 L25.5,98 M82.5,62 L82.5,98' },
  u: { dots: [[54, 80, DOT]] },
  o: { dots: [[25.5, 80, DOT], [82.5, 80, DOT]] },
}

const r1 = (n: number) => String(Math.round(n * 10) / 10)
const px = (x: number) => BOX.x + x * BOX.w
const py = (y: number, flip: boolean) => (flip ? BOX.bottom + (1 - y) * BOX.h : BOX.top + y * BOX.h)
const place = (d: string, flip: boolean) => d.replace(/(-?\d*\.?\d+),(-?\d*\.?\d+)/g, (_, x, y) => `${r1(px(+x))},${r1(py(+y, flip))}`)

export interface Glyph {
  d: string // strokes
  dots: Dot[] // filled dots
}

// A syllable — or, for letter charts, any part of one (empty strings leave a part out).
export function glyph(s: Syl): Glyph {
  const parts: string[] = []
  const dots: Dot[] = []
  const letter = (name: string, flip: boolean) => {
    const l = LETTERS[name]
    parts.push(place(l.d, flip))
    if (l.dot) dots.push([px(l.dot[0]), py(l.dot[1], flip), VOICE])
  }
  if (s.o) letter(s.o, false)
  const v = VOWEL_MARKS[s.v]
  if (v?.d) parts.push(v.d)
  if (v?.dots) dots.push(...v.dots)
  if (s.c) letter(s.c, true)
  return { d: parts.join(' '), dots }
}

// The drawing of one block, without the <svg> wrapper (so pages can reuse it as a <symbol>).
export function blockBody(s: Syl): string {
  const g = glyph(s)
  return `<path d="${g.d}"/>` + g.dots.map(([x, y, r]) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="currentColor" stroke="none"/>`).join('')
}

export const STYLE = `fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"`
export const blockId = (s: Syl) => `b-${s.o || 0}-${s.v || 0}-${s.c || 0}`

// A text as one standalone SVG picture. Items are words (their blocks), names (strings), or null
// for a sentence break.
export function textSVG(items: (Syl[] | string | null)[], perLine = 14): string {
  const gap = 14
  const rows: string[] = []
  let x = 0
  let y = 0
  let width = 0
  let n = 0
  const newline = () => {
    width = Math.max(width, x)
    x = 0
    y += CELL.h + 30
    n = 0
  }
  for (const it of items) {
    if (it === null) {
      if (x > 0) x += 40
      continue
    }
    const blocks = typeof it === 'string' ? 1 : it.length
    if (n && n + blocks > perLine) newline()
    if (typeof it === 'string') {
      const w = 40 + [...it].length * 62
      rows.push(`<text x="${x + w / 2}" y="${y + 104}" text-anchor="middle" font-size="70" fill="currentColor" stroke="none" font-family="sans-serif">${it.replace(/[<&>]/g, '')}</text>`)
      rows.push(`<path d="M${x + 6},${y + 36} L${x + 6},${y + 18} L${x + 24},${y + 18} M${x + w - 6},${y + 124} L${x + w - 6},${y + 142} L${x + w - 24},${y + 142}" stroke-width="5"/>`)
      x += w
    } else {
      for (const s of it) {
        rows.push(`<g transform="translate(${x},${y})">${blockBody(s)}</g>`)
        x += CELL.w
      }
    }
    x += gap
    n += blocks
  }
  width = Math.max(width, x)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 ${width + 6} ${y + CELL.h + 20}" ${STYLE}>${rows.join('')}</svg>\n`
}
