// Sounds and spelling of Luyan. A syllable is a first sound + a vowel, and may have a final sound.
// A closed syllable ends a content word; an open syllable is a grammar word or the class head that
// opens a two-syllable content word (words.ts). The two never overlap, so a stream of speech or
// writing splits into words in only one way.
// A syllable has three spellings: the Luyan block (see glyph.ts), a Hangul block that tells a
// Korean reader how to say it, and letters (mel, dun) for keyboards without Hangul.

export const ONSETS = ['p', 'b', 't', 'd', 'k', 'g', 'c', 'j', 's', 'h', 'm', 'n', 'l', 'w', 'y']
export const VOWELS = ['a', 'e', 'i', 'o', 'u']
export const CODAS = ['k', 'n', 't', 'l', 'm', 'p', 'ng']

export interface Syl {
  o: string
  v: string
  c: string // '' for an open syllable
}

export const roman = (s: Syl) => s.o + s.v + s.c
export const isOpen = (s: Syl) => s.c === ''
// An open syllable that is not a grammar word but the head of a two-syllable word: the second
// partner of a pair of consonants (p·b t·d k·g c·j l·n) before a, e or u. See words.ts.
export const isHead = (s: Syl) => isOpen(s) && 'bdgjn'.includes(s.o) && 'aeu'.includes(s.v)

// yi and wu do not exist: the glide would melt into the vowel.
export function isValid(s: Syl): boolean {
  return ONSETS.includes(s.o) && VOWELS.includes(s.v) && (s.c === '' || CODAS.includes(s.c)) && !(s.o === 'y' && s.v === 'i') && !(s.o === 'w' && s.v === 'u')
}

export function allSyllables(closed: boolean): Syl[] {
  const out: Syl[] = []
  for (const o of ONSETS) for (const v of VOWELS) for (const c of closed ? CODAS : ['']) if (isValid({ o, v, c })) out.push({ o, v, c })
  return out
}

// Letters → syllables. A consonant before a vowel always starts a new syllable, so "melteduk" can
// only be mel·te·duk. Returns null when the letters are not Luyan.
export function syllabify(text: string): Syl[] | null {
  const out: Syl[] = []
  const isV = (ch: string | undefined) => ch !== undefined && VOWELS.includes(ch)
  let i = 0
  while (i < text.length) {
    const o = text[i]
    const v = text[i + 1]
    if (!ONSETS.includes(o) || !isV(v)) return null
    i += 2
    let c = ''
    if (text.startsWith('ng', i) && !isV(text[i + 2])) c = 'ng'
    else if (CODAS.includes(text[i]) && !isV(text[i + 1])) c = text[i]
    i += c.length
    const s = { o, v, c }
    if (!isValid(s)) return null
    out.push(s)
  }
  return out
}

// ── Hangul: one block per syllable ──

const LEAD: Record<string, number> = { g: 0, n: 2, d: 3, l: 5, m: 6, b: 7, s: 9, j: 12, c: 14, k: 15, t: 16, p: 17, h: 18 }
const PLAIN: Record<string, number> = { a: 0, e: 5, i: 20, o: 8, u: 13 }
const GLIDE: Record<string, Record<string, number>> = { y: { a: 2, e: 7, o: 12, u: 17 }, w: { a: 9, e: 15, i: 16, o: 14 } }
const TAIL: Record<string, number> = { '': 0, k: 1, n: 4, l: 8, m: 16, p: 17, t: 19, ng: 21 }
// Spellings a Korean writer might reach for; they are read, but the standard block is shown back.
const LOOSE_VOWEL: Record<number, [string, string]> = { 1: ['', 'e'], 3: ['y', 'e'], 10: ['w', 'e'], 11: ['w', 'e'] }
const LOOSE_TAIL: Record<number, string> = { 2: 'k', 24: 'k', 7: 't', 20: 't', 22: 't', 23: 't', 25: 't', 26: 'p' }
const rev = (m: Record<string, number>) => new Map(Object.entries(m).map(([k, n]) => [n, k]))
const LEAD_R = rev(LEAD)
const PLAIN_R = rev(PLAIN)
const TAIL_R = rev(TAIL)

export function toBlock(s: Syl): string {
  const lead = s.o in GLIDE ? 11 : LEAD[s.o]
  const vowel = s.o in GLIDE ? GLIDE[s.o][s.v] : PLAIN[s.v]
  return String.fromCharCode(0xac00 + (lead * 21 + vowel) * 28 + TAIL[s.c])
}

export function fromBlock(ch: string): Syl | null {
  const code = ch.charCodeAt(0) - 0xac00
  if (ch.length !== 1 || code < 0 || code > 11171) return null
  const lead = Math.floor(code / 588)
  const vowel = Math.floor((code % 588) / 28)
  const tail = code % 28
  const c = TAIL_R.get(tail) ?? LOOSE_TAIL[tail]
  if (c === undefined) return null
  let o: string | undefined
  let v: string | undefined
  if (lead === 11) {
    for (const g of ['y', 'w']) for (const [vv, n] of Object.entries(GLIDE[g])) if (n === vowel) [o, v] = [g, vv]
    if (!o && LOOSE_VOWEL[vowel]?.[0]) [o, v] = LOOSE_VOWEL[vowel]
  } else {
    o = LEAD_R.get(lead)
    v = PLAIN_R.get(vowel) ?? (LOOSE_VOWEL[vowel]?.[0] === '' ? LOOSE_VOWEL[vowel][1] : undefined)
  }
  if (!o || !v) return null
  const s = { o, v, c }
  return isValid(s) ? s : null
}

export const isStandardBlock = (ch: string) => {
  const s = fromBlock(ch)
  return !!s && toBlock(s) === ch
}

// Letters ↔ Hangul for whole texts; anything that is not Luyan is left as it is.
export function toHangul(text: string): string {
  return text.replace(/[a-z]+/g, (w) => syllabify(w)?.map(toBlock).join('') ?? w)
}
// (A head stays with the syllable after it, and names in quotes stay as they are.)
export function toRoman(text: string): string {
  return text.replace(/"[^"]*"|[가-힣]/g, (ch) => {
    const s = fromBlock(ch)
    return s ? roman(s) + (isHead(s) ? '' : ' ') : ch
  }).replace(/ +/g, ' ').replace(/ (?=[.,!?])/g, '').trim()
}
