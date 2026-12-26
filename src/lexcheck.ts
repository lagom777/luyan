// Vocabulary rules, enforced by machine, so that a slip of the ear never passes for another word:
//   1. no two words differ in just one sound that listeners mix up (SIMILAR for grammar words;
//      for roots also NOISY: what merges in noise, on the phone or in fluent Korean);
//   2. roots of one field differ in at least two sounds, whatever the sounds — numbers and
//      pronouns in two clearly different ones;
//   3. the second syllable of a two-syllable root is not a word by itself, so a lost or misheard
//      head leaves no word at all.
// Roots are invented, so none may sound like a common Korean word or like the Korean for any
// meaning in the vocabulary.

import { type Syl, allSyllables, fromBlock, isOpen, isStandardBlock, roman, syllabify, toBlock } from './phonology.ts'
import { type Compound, type Entry, HEADS, PARTICLE, PARTICLES } from './words.ts'

export type Part = 'o' | 'v' | 'c' // first sound, vowel, final sound
export type Table = Record<Part, Set<string>>
const pairs = (groups: string) => new Set(groups.split(' ').flatMap((g) => g.split('/').flatMap((a, _, all) => all.filter((b) => b !== a).map((b) => `${a}|${b}`))))
export const SIMILAR_SOUNDS: Record<Part, string> = { o: 'p/b t/d k/g c/j m/n l/n', v: 'e/i o/u', c: 'p/t/k m/n/ng l/n' }
export const SIMILAR: Table = { o: pairs(SIMILAR_SOUNDS.o), v: pairs(SIMILAR_SOUNDS.v), c: pairs(SIMILAR_SOUNDS.c) }
export const NOISY: Table = {
  o: pairs('p/b t/d k/g c/j m/n l/n p/t/k b/d/g c/t c/k c/s j/d j/g s/h h/k h/p l/d m/b n/d w/b w/m w/l y/j'),
  v: pairs('e/i o/u a/e a/o i/u e/o'),
  c: pairs('p/t/k m/n/ng l/n p/m t/n k/ng l/t'),
}

// The sounds in which two words of the same shape differ; null when their shapes differ.
export function differences(a: Syl[], b: Syl[]): [part: Part, a: string, b: string][] | null {
  if (a.length !== b.length || a.some((s, i) => isOpen(s) !== isOpen(b[i]))) return null
  return a.flatMap((s, i) => (['o', 'v', 'c'] as const).filter((p) => s[p] !== b[i][p]).map((p): [Part, string, string] => [p, s[p], b[i][p]]))
}
export const isIn = (t: Table, [part, a, b]: [Part, string, string]) => t[part].has(`${a}|${b}`)
// One slip of the ear away from each other?
export const confusable = (a: Syl[], b: Syl[], t: Table) => {
  const d = differences(a, b)
  return d?.length === 1 && isIn(t, d[0])
}
// How far apart two words sound: 1 for every sound that differs, half for sounds that merge easily.
export const distance = (a: Syl[], b: Syl[]) => differences(a, b)?.reduce((n, d) => n + (isIn(NOISY, d) ? 0.5 : 1), 0) ?? Infinity

// Syllables no root may use: rude in Korean, English, Hindi (cut), Vietnamese (dit) or Arabic (nik), or so loaded in Korean (못, 잘, 준, 할, 십 …)
// that a Korean listener would hear the Korean word first.
export const BANNED = new Set('jot nom dik dit kok kum kun tit sit suk cut nik jap wop wap mot jal got jom mak jun jul hal han bol bon gal gan sip bek man dul set net'.split(' '))
// Everyday one-syllable Korean words.
const COMMON = `반 발 밤 밥 방 밧 판 팔 팟 달 담 답 당 탑 탕 탓 간 갓 감 갑 강 칼 칸 잔 잣 잘 잠 장 참 창 산 살 삼 삽 상 학 한 할 함 막 만 맛 말 맘 망 날 남 낫 난 약 양 왕
벨 펜 셈 셋 넷 젤 옛 웬 쳇 빈 빗 핀 팀 긴 길 김 깃 짐 집 짓 징 질 진 친 칠 침 칩 칫 식 신 실 심 십 힘 힝 밀 님
복 본 볼 봄 폭 폰 폼 독 돈 돌 동 톱 통 곡 곳 골 곰 공 콩 콜 족 종 좀 촌 총 속 손 솔 솜 송 혹 혼 홀 홈 목 못 몸 논 놈 농 욕 용 원 월
북 분 붓 불 품 풀 풍 둑 둘 국 군 굴 궁 죽 준 줄 줌 중 축 춤 충 숙 순 술 숨 숩 훗 문 물 눈 룰 룸`.split(/\s+/)

// The sound of every Korean word of one or two syllables among the meanings (and of verb stems:
// 살다 → 살), and of the everyday words above.
export function koreanSounds(kos: string[]): Map<string, string> {
  const out = new Map(COMMON.map((h) => [roman(fromBlock(h)!), h]))
  for (const ko of kos) {
    for (const m of ko.split(/[;,]\s*/).map((x) => x.replace(/\(.*?\)/g, '').trim())) {
      for (const word of [m, m.endsWith('다') ? m.slice(0, -1) : '']) {
        const syls = [...word].map(fromBlock)
        if (syls.length && syls.length < 3 && syls.every((s) => s)) out.set(syls.map((s) => roman(s!)).join(''), word)
      }
    }
  }
  return out
}

export interface LexIssue {
  kind: '표기' | '중복' | '금지' | '혼동' | '한국어' | '뜻 없음' | '겹말'
  word: string
  line: number
  message: string
}

const strict = (e: Entry) => e.field === '가리킴' || /^\d$/.test(e.gloss)

export function checkLexicon(entries: Entry[], compounds: Compound[] = []): LexIssue[] {
  const issues: LexIssue[] = []
  const seen = new Map<string, Entry>()
  const korean = koreanSounds(entries.map((e) => e.ko))
  for (const e of entries) {
    const add = (kind: LexIssue['kind'], message: string) => issues.push({ kind, word: e.h, line: e.line, message })
    const last = e.syls?.at(-1)
    if (!e.syls || !last) add('표기', '루얀 음절이 아닌 글자가 있다')
    else if (isOpen(last) || e.syls.length > 2) add('표기', '뜻말은 받침 있는 한 음절이거나, 머리 + 받침 있는 음절이다')
    else if (e.syls.length === 2 && roman(e.syls[0]) !== HEADS[e.field]) add('표기', HEADS[e.field] ? `분야 "${e.field}"의 머리는 "${toBlock(syllabify(HEADS[e.field])![0])}"다` : `분야 "${e.field}"에는 머리가 없다`)
    else if (![...e.h].every(isStandardBlock)) add('표기', `표준 표기는 "${e.syls.map(toBlock).join('')}"`)
    if (!e.ko || !e.field) add('뜻 없음', '뜻이나 분야가 비어 있다')
    if (!e.syls || !last) continue
    if (BANNED.has(roman(last))) add('금지', '쓰지 않기로 한 음절이다')
    if (korean.has(e.w)) add('한국어', `한국어 "${korean.get(e.w)}"와 소리가 같다 — 루얀 낱말은 새로 지은 말이어야 한다`)
    if (seen.has(e.w)) add('중복', `${seen.get(e.w)!.line}번째 줄에도 있다`)
    const twin = [...seen.values()].find((x) => x.gloss === e.gloss)
    if (twin) add('중복', `첫 뜻이 "${twin.h}"와 같다 (${e.gloss}) — 풀이가 헷갈린다`)
    seen.set(e.w, e)
  }
  const words = [...seen.values()]
  for (const [i, b] of words.entries()) {
    const add = (message: string) => issues.push({ kind: '혼동', word: b.h, line: b.line, message })
    const rest = b.syls!.length === 2 && seen.get(roman(b.syls![1]))
    if (rest) add(`머리를 놓치면 "${rest.h}"(${rest.gloss})가 된다`)
    for (const a of words.slice(0, i)) {
      const d = differences(a.syls!, b.syls!)
      if (!d) continue
      const who = `"${a.h}"(${a.gloss})`
      if (confusable(a.syls!, b.syls!, NOISY)) add(`${who}와 비슷한 소리 하나만 다르다 (${b.gloss})`)
      else if (a.field === b.field && d.length < 2) add(`같은 분야(${a.field})의 ${who}와 소리 하나만 다르다 (${b.gloss})`)
      else if (a.field === b.field && strict(a) && strict(b) && distance(a.syls!, b.syls!) < 2) add(`${who}와 더 뚜렷하게 달라야 한다 (${b.gloss})`)
    }
  }
  for (const [i, b] of PARTICLES.entries()) {
    for (const a of PARTICLES.slice(0, i)) if (confusable([a.syl], [b.syl], SIMILAR)) issues.push({ kind: '혼동', word: b.h, line: 0, message: `문법말 "${a.h}"와 비슷한 소리 하나만 다르다` })
  }
  const pairings = new Map<string, Compound>()
  for (const c of compounds) {
    const add = (message: string) => issues.push({ kind: '겹말', word: c.h, line: c.line, message })
    // a few have grammar words in them: 왜 is "for what", 모르다 is "not know"
    if (c.ws.length < 2 || c.ws.some((w) => !seen.has(w) && !PARTICLE.has(w))) add('겹말은 사전에 있는 낱말 둘 이상으로 만든다')
    const twin = pairings.get(c.ws.join(' '))
    if (twin) add(`${twin.line}번째 줄에도 있다 (${twin.gloss})`)
    pairings.set(c.ws.join(' '), c)
  }
  return issues
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

// Free forms for a new root — the head of its field and a closed syllable — that keep the rules.
// Best first: syllables no other root ends in, then the farthest from the roots of the field.
// Deterministic, so the same vocabulary always gets the same forms. (One-syllable forms are
// used up: 111 roots have one, and no other form passes the rules.)
export function candidates(field: string, ko: string, entries: Entry[]): { syls: Syl[]; h: string; w: string; gap: number }[] {
  if (!HEADS[field]) return []
  const head = syllabify(HEADS[field])![0]
  const short = new Set(entries.filter((e) => e.syls?.length === 1).map((e) => e.w))
  const long = entries.filter((e) => e.syls?.length === 2)
  const ends = new Set(long.map((e) => roman(e.syls![1])))
  const korean = koreanSounds([...entries.map((e) => e.ko), ko])
  return allSyllables(true)
    .map((s) => ({ syls: [head, s], h: toBlock(head) + toBlock(s), w: roman(head) + roman(s), last: roman(s) }))
    .filter(({ syls, w, last }) => !short.has(last) && !BANNED.has(last) && !korean.has(last) && !korean.has(w)
      && long.every((e) => !confusable(syls, e.syls!, NOISY) && (e.field !== field || differences(syls, e.syls!)!.length > 1)))
    .map((x) => ({ ...x, gap: Math.min(3, ...long.filter((e) => e.field === field).map((e) => distance(x.syls, e.syls!))) }))
    .sort((a, b) => +ends.has(a.last) - +ends.has(b.last) || b.gap - a.gap || hash(a.w + ko) - hash(b.w + ko))
}
