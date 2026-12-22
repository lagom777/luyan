// Pictures for the README, where a web page cannot be shown: sentences in the script with their
// reading and meaning, and the chart of letters. They bring their own paper, so they read the same
// on a light and on a dark page.

import { type Syl, VOWELS, roman, syllabify, toBlock, toRoman } from './phonology.ts'
import { BAND, CELL, STYLE, blockBody } from './glyph.ts'
import { type Lang, byGloss, compose as T } from './words.ts'
import { tokenize } from './parser.ts'
import { gloss, reading } from './render.ts'

const [INK, RED, MUTED, PAPER, WHITE, LINE] = ['#1c1b22', '#b23a1e', '#6f6d78', '#faf8f3', '#ffffff', '#e3dfd4']
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const label = (x: number, y: number, text: string, size: number, fill: string, weight = 400, anchor = 'middle') =>
  `<text x="${Math.round(x)}" y="${Math.round(y)}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(text)}</text>`
const paper = (w: number, h: number, title: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" font-family="system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif"><title>${esc(title)}</title><rect width="${w}" height="${h}" rx="16" fill="${PAPER}"/>${body}</svg>\n`
// Blocks side by side from x, scaled; dy moves a single letter up to its band.
const draw = (syls: Syl[], x: number, y: number, scale: number, color: string, dy = 0) =>
  `<g transform="translate(${x.toFixed(1)},${y}) scale(${scale})" color="${color}" ${STYLE}>${syls.map((s, i) => `<g transform="translate(${i * CELL.w},${-dy})">${blockBody(s)}</g>`).join('')}</g>`

const WIDTH = 860

// Each sentence on a card: the script, the reading, word meanings, and what it says.
export function sentencePicture(sentences: [text: string, means: string][], lang: Lang = 'ko'): string {
  const [scale, high] = [0.46, 190]
  const body = sentences.map(([text, means], row) => {
    const top = 20 + row * (high + 14)
    const toks = tokenize(text).toks
    const wide = (s: string) => [...s].reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 12 : 7), 0)
    const under = (t: (typeof toks)[number]) => gloss(t, lang).replace(/[[\]]/g, '')
    const cols = toks.map((t) => Math.max(t.syls!.length * CELL.w * scale, wide(under(t))) + 16)
    let x = 38
    const words = toks.map((t, i) => {
      const [mid, w] = [x + cols[i] / 2, t.syls!.length * CELL.w * scale]
      x += cols[i]
      const color = t.particle ? RED : INK
      return draw(t.syls!, mid - w / 2, top + 16, scale, color) + label(mid, top + 112, reading(t, lang), 17, INK, 600) + label(mid, top + 132, under(t), 12.5, t.particle ? RED : MUTED)
    })
    return `<rect x="20" y="${top}" width="${WIDTH - 40}" height="${high}" rx="12" fill="${WHITE}" stroke="${LINE}"/>${words.join('')}${label(46, top + 168, means, 17, INK, 400, 'start')}`
  })
  return paper(WIDTH, 26 + sentences.length * (high + 14), sentences.map(([t, means]) => `${lang === 'en' ? toRoman(t) : t} — ${means}`).join(' / '), body.join(''))
}

// The sixteen letters by the rules that make them, the five vowel marks, and a block being built.
export function letterPicture(lang: Lang = 'ko'): string {
  const en = lang === 'en'
  const SOUND: Record<string, string> = en ? { ng: 'at the end', c: '“ch”', a: '“ah”', e: '“eh”', i: '“ee”', o: '“oh”', u: '“oo”' } : { p: 'ㅍ', b: 'ㅂ', m: 'ㅁ', t: 'ㅌ', d: 'ㄷ', n: 'ㄴ', k: 'ㅋ', g: 'ㄱ', ng: '받침 ㅇ', c: 'ㅊ', j: 'ㅈ', s: 'ㅅ', h: 'ㅎ', l: 'ㄹ', y: '야·유', w: '와·위', a: 'ㅏ', e: 'ㅔ', i: 'ㅣ', o: 'ㅗ', u: 'ㅜ' }
  const cell = (x: number, y: number, s: Syl, band: 'o' | 'v' | 'c', a: string, b: string) =>
    `<rect x="${x}" y="${y}" width="78" height="84" rx="10" fill="${WHITE}" stroke="${LINE}"/>${draw([s], x + 39 - CELL.w * 0.23, y + 10, 0.46, INK, BAND[band][0])}${label(x + 39, y + 56, a, 15, INK, 600)}${label(x + 39, y + 73, b, 12, MUTED)}`
  const letter = (x: number, y: number, n: string) => (n === 'ng' ? cell(x, y, { o: '', v: '', c: 'ng' }, 'c', n, SOUND[n]) : cell(x, y, { o: n, v: '', c: '' }, 'o', n, SOUND[n] ?? ''))
  const group = (x: number, y: number, names: string[]) => names.map((n, i) => letter(x + i * 84, y, n)).join('')
  const mel = byGloss('나')!.syls![0]
  const plus = (x: number, sign: string) => label(x, 446, sign, 22, MUTED)
  const body = [
    label(24, 38, en ? 'Consonants: made in the same place, drawn alike. A dot adds voice, a closed side makes it nasal' : '첫소리 — 같은 자리의 소리는 같은 모양. 점을 찍으면 울림소리, 막으면 콧소리', 15, INK, 600, 'start'),
    group(24, 52, ['p', 'b', 'm']), group(300, 52, ['t', 'd', 'n']), group(576, 52, ['k', 'g', 'ng']),
    group(24, 146, ['c', 'j']), group(300, 146, ['s', 'h', 'l']), group(576, 146, ['y', 'w']),
    label(24, 264, en ? 'Vowels' : '모음', 15, INK, 600, 'start'),
    ...VOWELS.map((v, i) => cell(24 + i * 84, 278, { o: '', v, c: '' }, 'v', v, SOUND[v])),
    label(24, 396, en ? 'Stack first sound, vowel and final sound from top to bottom. A final is the same letter upside down' : '첫소리 · 모음 · 받침을 위에서 아래로 쌓는다. 받침은 같은 글자를 뒤집은 것', 15, INK, 600, 'start'),
    cell(24, 410, { o: mel.o, v: '', c: '' }, 'o', mel.o, en ? 'first' : '첫소리'), plus(119, '+'),
    cell(136, 410, { o: '', v: mel.v, c: '' }, 'v', mel.v, en ? 'vowel' : '모음'), plus(231, '+'),
    cell(248, 410, { o: '', v: '', c: mel.c }, 'c', mel.c, en ? 'final' : '받침'), plus(343, '='),
    draw([mel], 366, 410, 0.52, INK), label(394, 512, en ? `${roman(mel)}: I` : `${toBlock(mel)} — 나`, 14, INK, 600),
    draw([syllabify('lu')![0]], 560, 410, 0.52, RED), draw(byGloss('무엇')!.syls!, 622, 410, 0.52, INK), label(619, 512, en ? `${toRoman(T('lu 무엇'))}: how?` : `${T('lu 무엇')} — 어떻게?`, 14, INK, 600),
  ]
  return paper(WIDTH, 530, en ? 'The Luyan script: sixteen consonants, five vowels, and how a block is built' : '루얀 글자: 첫소리 열여섯, 모음 다섯, 쌓는 법', body.join(''))
}
