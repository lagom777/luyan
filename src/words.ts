// Every word of Luyan. Grammar words are open syllables and form a closed table below. Content
// words (roots) live in lexicon.tsv: the ones used most are one closed syllable, the others are a
// head — an open syllable that names their class — and a closed syllable. Fixed pairings of roots
// live in compounds.tsv.
//
// One rule places every open syllable. Consonants come in partners (s·c k·g t·d p·b l·n y·w), and
// a·e·u take the first partner, i·o the second. So no two grammar words differ only in a pair of
// similar sounds (p/b, e/i, o/u …): te → ti or te → de is never another word. What is left over,
// the second partner with a·e·u, makes the heads.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Syl, fromBlock, roman, syllabify, toBlock } from './phonology.ts'

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

export type Lang = 'ko' | 'en' // the languages meanings are given in
export type Kind = 'frame' | 'tam' | 'neg' | 'obj' | 'rel' | 'of' | 'conj' | 'relcl' | 'end' | 'and' | 'or' | 'but'

export const KIND_KO: Record<Kind, string> = {
  frame: '틀말', tam: '때말', neg: '부정', obj: '목적어 표시', rel: '관계말', of: '소유', conj: '절 잇기',
  relcl: '관계절', end: '절 닫기', and: '그리고', or: '또는', but: '그러나',
}

export interface Particle {
  w: string // letters
  h: string // Hangul reading
  syl: Syl
  kind: Kind
  gloss: string // short label used in interlinear glosses
  ko: string
  en: string // short gloss, then — a longer label where one helps
  act?: string // frames: the speech act
  evidence?: string // statement frames: how the speaker knows
  subject?: string // frames: the subject when none is said (meaning of a pronoun root)
}

const make = (w: string, kind: Kind, gloss: string, ko: string, en: string, extra: Partial<Particle> = {}): Particle => {
  const syl = syllabify(w)![0]
  return { w, h: toBlock(syl), syl, kind, gloss, ko, en, ...extra }
}
const frame = (w: string, act: string, gloss: string, ko: string, en: string, extra: Partial<Particle> = {}) => make(w, 'frame', gloss, ko, en, { act, ...extra })

export const PARTICLES: Particle[] = [
  // ㅅ·ㅊ: 진술 — 모음이 앎의 출처를 말한다. ㅅ은 내가 아는 것, ㅊ은 남에게서 온 것.
  frame('sa', '진술', '[직접]', '진술 — 직접 보고 듣고 겪어서 안다', 'direct — I saw or did it myself', { evidence: '직접' }),
  frame('se', '진술', '[추론]', '진술 — 근거로 미루어 안다', 'inferred — I worked it out', { evidence: '추론' }),
  frame('ci', '진술', '[전언]', '진술 — 사람에게 들었다', 'hearsay — a person told me', { evidence: '전언' }),
  frame('co', '진술', '[기계]', '진술 — AI·검색·기록·기계가 그렇다고 한다', 'AI/record — an AI or a record says so', { evidence: 'AI·기록' }),
  frame('su', '진술', '[짐작]', '진술 — 짐작이다, 확실하지 않다', 'guess — I am guessing', { evidence: '짐작' }),
  // ㅋ·ㄱ: 상대에게 답이나 행동을 구한다.
  frame('ka', '질문', '[질문]', '질문', 'question'),
  frame('ke', '확인 질문', '[확인]', '확인 질문 — …지?', 'right? — asking to confirm'),
  frame('gi', '부탁', '[부탁]', '부탁 — …해 주세요', 'please — request', { subject: '너' }),
  frame('go', '지시', '[지시]', '지시 — …하라 (절차, AI에게 시킬 때)', 'command', { subject: '너' }),
  frame('ku', '권유', '[권유]', '권유 — 같이 …하자', "let's — suggestion", { subject: '우리' }),
  // ㅎ: 말하는 이 자신의 말.
  frame('hi', '약속', '[약속]', '약속·의지 — …할게', 'promise', { subject: '나' }),
  frame('ho', '감탄·인사', '[감탄]', '감탄·인사', 'oh — feeling, greeting'),

  // ㅌ·ㄷ: 때말 — 모든 술어를 연다 (그래서 주어가 어디서 끝나는지 보인다).
  // 소리가 가까운 것끼리 뜻도 가깝다(현재·진행, 과거·완료): 잘못 들어도 덜 어긋난다.
  make('ta', 'tam', '[현재]', '현재·일반', 'present'),
  make('te', 'tam', '[진행]', '진행 중', 'ongoing'),
  make('di', 'tam', '[과거]', '과거', 'past'),
  make('do', 'tam', '[완료]', '완료 — 이미 끝났다', 'done — already finished'),
  make('tu', 'tam', '[미래]', '미래', 'future'),

  // ㄹ·ㄴ, y·w: 역할과 관계.
  make('ya', 'obj', '[을]', '목적어 (을/를)', 'obj — object'),
  make('la', 'rel', '[에서]', '~에, ~에서 (장소·때)', 'at — at, in, on'),
  make('le', 'rel', '[에게]', '~에게, ~로, ~까지', 'to — to, until'),
  make('ni', 'rel', '[부터]', '~부터, ~보다', 'from — from, than'),
  make('no', 'rel', '[로]', '~로 (도구), ~와 함께', 'with — with, by means of'),
  make('lu', 'rel', '[처럼]', '~처럼, ~로서', 'like — like, as'),
  make('wo', 'rel', '[위해]', '~을 위해, ~하려고', 'for — for, in order to'),
  make('yu', 'rel', '[대해]', '~에 대해', 'about'),
  make('ye', 'of', '[의]', '~의', 'of'),

  // ㅍ·ㅂ: 잇기. w: 절. ㅁ: 부정과 닫기.
  make('pa', 'and', '[그리고]', '그리고, ~와', 'and'),
  make('pe', 'but', '[그러나]', '그러나, 하지만, 그런데', 'but'),
  make('bi', 'or', '[또는]', '또는', 'or'),
  make('bo', 'conj', '[만약]', '만약 ~면', 'if'),
  make('pu', 'conj', '[때문]', '~ 때문에', 'because'),
  make('wa', 'conj', '[~것]', '~라는 것, ~라고 (내용절)', 'that — (say) that'),
  make('we', 'relcl', '[~하는]', '~하는, ~한 (관계절)', 'who/which'),
  make('ma', 'neg', '[부정]', '안, 아니다', 'not'),
  make('mu', 'end', '[끝]', '(절이 여기서 끝남)', 'end — closes a clause'),
]

// 갈래 머리: 분야 → 두 음절 뜻말의 첫 음절. 자음이 큰 갈래, 모음이 작은 갈래다. 빈자리: da
export const HEADS: Record<string, string> = {
  자연: 'ba', 몸: 'be', 사람: 'bu', // 세상에 있는 것
  움직임: 'ga', 물건: 'ge', 다룸: 'gu', // 하는 일과 쓰는 것
  앎: 'ja', 마음: 'je', 정보: 'ju', // 머릿속
  성질: 'na', 빛깔: 'ne', 수: 'nu', // 어떠한가, 얼마인가
  곳: 'de', 때: 'du', // 어디, 언제
}
export const FIELD_EN: Record<string, string> = {
  가리킴: 'pronouns', 수: 'numbers', 사람: 'people', 몸: 'body', 자연: 'nature', 곳: 'places', 때: 'time', 물건: 'things', 정보: 'information', 앎: 'knowing',
  움직임: 'doing', 다룸: 'handling', 마음: 'feelings', 성질: 'qualities', 빛깔: 'colors', 인사: 'greetings',
}
export const HEAD_FIELD = new Map(Object.entries(HEADS).map(([field, w]) => [w, field]))

export const PARTICLE = new Map(PARTICLES.map((x) => [x.w, x]))
// Hangul reading of a grammar word, for messages: P('wa') → 와
export const P = (w: string) => PARTICLE.get(w)!.h

export interface Entry {
  h: string // Hangul reading, as written in the file
  syls: Syl[] | null // null when the reading is not made of Luyan syllables
  w: string // letters ('' when syls is null)
  ko: string
  field: string
  gloss: string // the first Korean meaning, and
  en: string
  glossEn: string // the first English one
  line: number
}

const firstOf = (meanings: string) => meanings.split(/[;,]/)[0].replace(/\(.*?\)/g, '').trim()
const rows = (path: string, header: string) =>
  readFileSync(path, 'utf8').split('\n').map((raw, i) => ({ cols: raw.trimEnd().split('\t'), line: i + 1 })).filter(({ cols }) => cols[0] && !cols[0].startsWith('#') && cols[0] !== header)

// lexicon.tsv: 낱말(한글 읽기) <tab> 뜻 <tab> 분야 <tab> 영어 뜻
export function loadLexicon(path = join(ROOT, 'lexicon.tsv')): Entry[] {
  return rows(path, '낱말').map(({ cols: [h, ko = '', field = '', en = ''], line }) => {
    const syls = [...h].map(fromBlock)
    const ok = syls.length > 0 && syls.every((s) => s !== null)
    return { h, syls: ok ? (syls as Syl[]) : null, w: ok ? (syls as Syl[]).map(roman).join('') : '', ko, field, gloss: firstOf(ko), en, glossEn: firstOf(en), line }
  })
}

let cache: Map<string, Entry> | null = null
export function lexicon(): Map<string, Entry> {
  if (!cache) cache = new Map(loadLexicon().filter((e) => e.syls).map((e) => [e.w, e]))
  return cache
}
export const byGloss = (gloss: string) => [...lexicon().values()].find((e) => e.gloss === gloss)

export interface Compound {
  h: string // roots separated by spaces
  ws: string[]
  ko: string
  gloss: string // the first meaning, in Korean and
  en: string
  glossEn: string // in English
  line: number
}

// compounds.tsv: 겹말(뜻말 여럿) <tab> 뜻 <tab> 영어 뜻
export function loadCompounds(path = join(ROOT, 'compounds.tsv')): Compound[] {
  return rows(path, '겹말').map(({ cols: [h, ko = '', en = ''], line }) => ({ h, ws: h.split(' ').map((b) => [...b].map((ch) => { const s = fromBlock(ch); return s ? roman(s) : '?' }).join('')), ko, gloss: firstOf(ko), en, glossEn: firstOf(en), line }))
}

// Korean particles that depend on a final consonant: "물"은, "막"이에요, "사"를.
function batchim(s: string): boolean {
  const ch = [...s.replace(/["”」)]+$/, '')].pop() ?? ''
  const code = ch.charCodeAt(0) - 0xac00
  return code >= 0 && code <= 11171 && code % 28 !== 0
}
export const eun = (s: string) => s + (batchim(s) ? '은' : '는')
export const eul = (s: string) => s + (batchim(s) ? '을' : '를')
export const ieyo = (s: string) => s + (batchim(s) ? '이에요' : '예요')

// Build Luyan text from grammar words (by letters) and roots (by first meaning; _ for a space):
// compose('sa 나 di 먹다 ya 과일') → 사 멜 디 멩 야 게왓. Documentation is written this way, so
// its examples cannot drift from the vocabulary.
export function compose(spec: string): string {
  return spec.split(/("[^"]*")/).map((part) => (part.startsWith('"') ? part : part.replace(/[^\s.,!?…()=·]+/g, (k) => {
    const h = PARTICLE.get(k)?.h ?? byGloss(k.replace(/_/g, ' '))?.h
    if (!h) throw new Error(`compose: "${k}"는 문법말도 뜻말도 아니다`)
    return h
  }))).join('')
}
