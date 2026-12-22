// The Luyan font, 루얀.ttf: a TrueType file written table by table, with no tools.
// It needs no keyboard of its own, because it shows the *reading* as script. Typed on a Korean
// keyboard, every Hangul block that reads as a Luyan syllable is drawn as that syllable; typed in
// letters, a first sound and a vowel (and a final sound) join into the block. Each of the 584
// blocks is a composite of its letters, so the file holds little more than the 27 letter shapes.

import { CODAS, ONSETS, VOWELS, allSyllables, fromBlock, roman } from './phonology.ts'
import { CELL, STROKE, glyph } from './glyph.ts'
import { type Contour, outline } from './outline.ts'

const K = 7.5 // font units per drawing unit; the font size is 1000 units
const SIDE = 20 // room on either side of a block
const DROP = 230 // how far a block reaches below the line of writing
const ADVANCE = CELL.w * K + SIDE * 2
const SPACE = 220
const [ASCENT, DESCENT, LINE_GAP] = [980, 240, 60]
// Seconds since 1904, as the format counts time — fixed, so the same tables give the same file.
const MADE = Date.UTC(2026, 11, 22) / 1000 + 2082844800

type Bytes = number[]
const u16 = (n: number): Bytes => [(n >> 8) & 255, n & 255] // negative numbers too
const u32 = (n: number): Bytes => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const tag = (s: string): Bytes => [...s].map((ch) => ch.charCodeAt(0))
const pad = (b: Bytes): Bytes => [...b, ...Array((4 - (b.length % 4)) % 4).fill(0)]
function checksum(b: Bytes): number {
  let s = 0
  for (let i = 0; i < b.length; i += 4) s = (s + (b[i] ?? 0) * 0x1000000 + (((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0))) >>> 0
  return s
}
// Subtables behind a list of their offsets; the offsets count from `before` bytes ahead of the list.
function behind(before: number, tables: Bytes[]): Bytes {
  let at = before + tables.length * 2
  const offsets = tables.flatMap((t) => {
    const o = u16(at)
    at += t.length
    return o
  })
  return [...offsets, ...tables.flat()]
}

// ── glyphs ──

type Box = [xMin: number, yMin: number, xMax: number, yMax: number]
interface Glyph {
  advance: number
  box: Box
  data: Bytes
  points: number
  contours: number
  parts: number // 0 for a drawn glyph, else the number of glyphs it is composed of
}

const around = (boxes: Box[]): Box => [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))]

function drawn(contours: Contour[]): Glyph {
  const pts = contours.flat()
  const box = around(pts.map((p) => [p.x, p.y, p.x, p.y]))
  let end = -1
  const ends = contours.flatMap((c) => u16((end += c.length)))
  const flags = pts.map((p, i) => (p.on ? 1 : 0) | (i ? 0 : 0x40)) // 0x40: contours may overlap (the two strokes of a cross)
  const steps = (k: 'x' | 'y') => pts.flatMap((p, i) => u16(p[k] - (i ? pts[i - 1][k] : 0)))
  const data = [...u16(contours.length), ...box.flatMap(u16), ...ends, ...u16(0), ...flags, ...steps('x'), ...steps('y')]
  return { advance: ADVANCE, box, data, points: pts.length, contours: contours.length, parts: 0 }
}

function composed(ids: number[], glyphs: Glyph[]): Glyph {
  const parts = ids.map((id) => glyphs[id])
  const box = around(parts.map((g) => g.box))
  // Each part sits where it was drawn (offset 0, 0); 0x20 says another part follows.
  const data = [...u16(-1), ...box.flatMap(u16), ...ids.flatMap((id, i) => [...u16(0x0006 | (i ? 0 : 0x0200) | (i < ids.length - 1 ? 0x0020 : 0)), ...u16(id), 0, 0])]
  return { advance: ADVANCE, box, data, points: parts.reduce((n, g) => n + g.points, 0), contours: parts.reduce((n, g) => n + g.contours, 0), parts: ids.length }
}

// Whole font units, and no point twice in a row.
const tidy = (c: Contour): Contour =>
  c.map((p) => ({ ...p, x: Math.round(p.x), y: Math.round(p.y) })).filter((p, i, all) => {
    const q = all[(i || all.length) - 1]
    return !(p.on && q.on && p.x === q.x && p.y === q.y)
  })

// One letter or vowel mark, at its place in the block.
function letter(o: string, v: string, c: string): Glyph {
  const g = glyph({ o, v, c })
  const dots = g.dots.map(([x, y, r]): [number, number, number] => [x, y, r * K])
  return drawn(outline(g.d, dots, (STROKE / 2) * K, ([x, y]) => [x * K + SIDE, (CELL.h - y) * K - DROP]).map(tidy))
}

// ── tables ──

// What is typed → the glyph that is shown (the format-4 table, enough for Hangul and letters).
function cmap(shown: Map<number, number>): Bytes {
  const segs: [start: number, end: number, delta: number][] = []
  for (const code of [...shown.keys()].sort((a, b) => a - b)) {
    const delta = shown.get(code)! - code
    const s = segs[segs.length - 1]
    if (s && code === s[1] + 1 && delta === s[2]) s[1] = code
    else segs.push([code, code, delta])
  }
  segs.push([0xffff, 0xffff, 1]) // the closing entry the format asks for
  const n = segs.length
  const log = Math.floor(Math.log2(n))
  const table = [
    ...u16(4), ...u16(16 + n * 8), ...u16(0), ...u16(n * 2), ...u16(2 << log), ...u16(log), ...u16(n * 2 - (2 << log)),
    ...segs.flatMap((s) => u16(s[1])), ...u16(0), ...segs.flatMap((s) => u16(s[0])), ...segs.flatMap((s) => u16(s[2])), ...segs.flatMap(() => u16(0)),
  ]
  return [...u16(0), ...u16(2), ...u16(0), ...u16(3), ...u32(20), ...u16(3), ...u16(1), ...u32(20), ...table]
}

function names(): Bytes {
  const list: [language: number, id: number, text: string][] = [
    [0x409, 1, 'Luyan'], [0x409, 2, 'Regular'], [0x409, 3, 'Luyan Regular 0.2'], [0x409, 4, 'Luyan'], [0x409, 5, 'Version 0.2'], [0x409, 6, 'Luyan-Regular'],
    [0x412, 1, '루얀'], [0x412, 4, '루얀'], // what Korean menus show
  ]
  const strings: Bytes = []
  const records = list.flatMap(([language, id, text]) => {
    const bytes = [...text].flatMap((ch) => u16(ch.charCodeAt(0)))
    const record = [...u16(3), ...u16(1), ...u16(language), ...u16(id), ...u16(bytes.length), ...u16(strings.length)]
    strings.push(...bytes)
    return record
  })
  return [...u16(0), ...u16(list.length), ...u16(6 + records.length), ...records, ...strings]
}

type Ligature = [first: number, rest: number[], to: number]

// One lookup that replaces runs of glyphs by one glyph; of two that fit, the longer wins.
function ligatures(list: Ligature[]): Bytes {
  const firsts = [...new Set(list.map((l) => l[0]))].sort((a, b) => a - b)
  const sets = firsts.map((first) => {
    const mine = list.filter((l) => l[0] === first).sort((a, b) => b[1].length - a[1].length)
    return [...u16(mine.length), ...behind(2, mine.map(([, rest, to]) => [...u16(to), ...u16(rest.length + 1), ...rest.flatMap(u16)]))]
  })
  const body = behind(6, sets)
  const coverage = [...u16(1), ...u16(firsts.length), ...firsts.flatMap(u16)]
  return [...u16(4), ...u16(0), ...u16(1), ...u16(8), ...u16(1), ...u16(6 + body.length), ...u16(sets.length), ...body, ...coverage]
}

// The substitution table: every lookup, always on (ccmp, and liga for programs that only know that).
function gsub(lookups: Bytes[]): Bytes {
  const all = lookups.flatMap((_, i) => u16(i))
  const scripts = [...u16(2), ...tag('DFLT'), ...u16(14), ...tag('latn'), ...u16(14), ...u16(4), ...u16(0), ...u16(0), ...u16(0xffff), ...u16(2), ...u16(0), ...u16(1)]
  const features = [...u16(2), ...tag('ccmp'), ...u16(14), ...tag('liga'), ...u16(14), ...u16(0), ...u16(lookups.length), ...all]
  const list = [...u16(lookups.length), ...behind(2, lookups)]
  return [...u16(1), ...u16(0), ...u16(10), ...u16(10 + scripts.length), ...u16(10 + scripts.length + features.length), ...scripts, ...features, ...list]
}

export function buildFont(): Uint8Array {
  const glyphs: Glyph[] = []
  const add = (g: Glyph) => glyphs.push(g) - 1
  const box = (x0: number, y0: number, x1: number, y1: number, on = true) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(([x, y]) => ({ x, y, on }))
  add(drawn([box(90, -160, ADVANCE - 90, 900), box(140, -110, ADVANCE - 140, 850).reverse()])) // glyph 0: an empty frame for anything missing
  const space = add({ advance: SPACE, box: [0, 0, 0, 0], data: [], points: 0, contours: 0, parts: 0 })
  const first = Object.fromEntries(ONSETS.map((o) => [o, add(letter(o, '', ''))]))
  const mark = Object.fromEntries(VOWELS.map((v) => [v, add(letter('', v, ''))]))
  const final = Object.fromEntries(CODAS.map((c) => [c, add(letter('', '', c))]))
  const block: Record<string, number> = {}
  for (const s of [...allSyllables(false), ...allSyllables(true)]) block[roman(s)] = add(composed([first[s.o], mark[s.v], ...(s.c ? [final[s.c]] : [])], glyphs))

  // Typed in Hangul: every block that reads as a Luyan syllable, and single letters while a block is being typed.
  const shown = new Map([[0x20, space], [0xa0, space]])
  for (let code = 0xac00; code <= 0xd7a3; code++) {
    const s = fromBlock(String.fromCharCode(code))
    if (s) shown.set(code, block[roman(s)])
  }
  for (const [i, ch] of [...'ㅍㅂㅌㄷㅋㄱㅊㅈㅅㅎㅁㄴㄹ'].entries()) shown.set(ch.charCodeAt(0), first[ONSETS[i]])
  for (const [i, ch] of [...'ㅏㅔㅣㅗㅜ'].entries()) shown.set(ch.charCodeAt(0), mark[VOWELS[i]])
  // Typed in letters: each letter shows itself; then first sound + vowel join, then a final sound joins on.
  // A consonant before a vowel has joined that vowel by then, so "tangak" can only become tan·gak.
  for (const [ch, id] of Object.entries({ ...first, ...mark })) shown.set(ch.charCodeAt(0), id)
  const open = allSyllables(false).map((s): Ligature => [first[s.o], [mark[s.v]], block[roman(s)]])
  const closed = allSyllables(true).map((s): Ligature => [block[s.o + s.v], [...s.c].map((ch) => first[ch]), block[roman(s)]])

  const inked = glyphs.filter((g) => g.data.length)
  const whole = around(inked.map((g) => g.box))
  const most = (f: (g: Glyph) => number, composite: boolean) => Math.max(...glyphs.filter((g) => !!g.parts === composite).map(f))
  const glyf: Bytes = []
  const loca: Bytes = []
  for (const g of glyphs) {
    loca.push(...u16(glyf.length / 2))
    glyf.push(...pad(g.data))
  }
  loca.push(...u16(glyf.length / 2))

  return sfnt({
    head: [
      ...u32(0x00010000), ...u32(0x00003333), ...u32(0), ...u32(0x5f0f3cf5), ...u16(0x000b), ...u16(1000),
      ...u32(0), ...u32(MADE), ...u32(0), ...u32(MADE), ...whole.flatMap(u16), ...u16(0), ...u16(8), ...u16(2), ...u16(0), ...u16(0),
    ],
    hhea: [...u32(0x00010000), ...u16(ASCENT), ...u16(-DESCENT), ...u16(LINE_GAP), ...u16(ADVANCE), ...u16(whole[0]), ...u16(ADVANCE - whole[2]), ...u16(whole[2]), ...u16(1), ...Array(14).fill(0), ...u16(glyphs.length)],
    maxp: [
      ...u32(0x00010000), ...u16(glyphs.length), ...u16(most((g) => g.points, false)), ...u16(most((g) => g.contours, false)),
      ...u16(most((g) => g.points, true)), ...u16(most((g) => g.contours, true)), ...u16(2), ...Array(12).fill(0), ...u16(3), ...u16(1),
    ],
    'OS/2': [
      ...u16(4), ...u16(ADVANCE), ...u16(400), ...u16(5), ...u16(0),
      ...[650, 600, 0, 75, 650, 600, 0, 350, 50, 370].flatMap(u16), // sub- and superscript sizes and offsets; strike-through size and height
      ...u16(0), ...Array(10).fill(0),
      ...u32(1), ...u32((1 << 20) | (1 << 24)), ...u32(0), ...u32(0), // holds: basic Latin, Hangul letters, Hangul syllables
      ...tag('LUYN'), ...u16(0x00c0), ...u16(0x20), ...u16(Math.max(...shown.keys())),
      ...u16(ASCENT), ...u16(-DESCENT), ...u16(LINE_GAP), ...u16(ASCENT), ...u16(DESCENT),
      ...u32((1 << 0) | (1 << 19)), ...u32(0), // code pages: Latin 1, Korean
      ...u16(740), ...u16(whole[3]), ...u16(0), ...u16(0x20), ...u16(3),
    ],
    hmtx: glyphs.flatMap((g) => [...u16(g.advance), ...u16(g.box[0])]),
    cmap: cmap(shown),
    loca,
    glyf,
    name: names(),
    post: [...u32(0x00030000), ...u32(0), ...u16(-210), ...u16(50), ...Array(20).fill(0)],
    GSUB: gsub([ligatures(open), ligatures(closed)]),
  })
}

// The file: a directory of the tables in the order of their names, then the tables.
function sfnt(tables: Record<string, Bytes>): Uint8Array {
  const tags = Object.keys(tables).sort()
  const n = tags.length
  const log = Math.floor(Math.log2(n))
  const directory: Bytes = []
  let body: Bytes = []
  for (const t of tags) {
    directory.push(...tag(t), ...u32(checksum(tables[t])), ...u32(12 + n * 16 + body.length), ...u32(tables[t].length))
    body = body.concat(pad(tables[t]))
  }
  const file = [...u32(0x00010000), ...u16(n), ...u16(16 << log), ...u16(log), ...u16(n * 16 - (16 << log)), ...directory, ...body]
  // The head table holds a number that brings the sum of the whole file to a fixed value.
  const fix = 12 + n * 16 + tags.slice(0, tags.indexOf('head')).reduce((at, t) => at + pad(tables[t]).length, 0) + 8
  file.splice(fix, 4, ...u32(0xb1b0afba - checksum(file)))
  return Uint8Array.from(file)
}
