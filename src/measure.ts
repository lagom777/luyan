// What the documentation claims, measured: how long texts are next to natural languages, and what
// happens when one sound is heard wrong. README, the page and `루얀 통계` take their numbers from
// here, so none of them can go stale.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CODAS, ONSETS, type Syl, VOWELS, fromBlock, isOpen, isValid, toBlock } from './phonology.ts'
import { PARTICLES, ROOT, loadCompounds, loadLexicon } from './words.ts'
import { NOISY, type Part, SIMILAR, isIn } from './lexcheck.ts'
import { parse, tokenize } from './parser.ts'
import { examples } from './llms.ts'

// ── length ──

export interface Size {
  syllables: number
  sounds: number // consonants, vowels and glides — closer to speaking time than syllables are
}
const total = (sizes: Size[]): Size => ({ syllables: sizes.reduce((n, s) => n + s.syllables, 0), sounds: sizes.reduce((n, s) => n + s.sounds, 0) })

// Korean as it is read aloud: 200만 → 이백만, AI → 에이아이.
const READ: [RegExp, string][] = [[/200만/g, '이백만'], [/(\d)\.(?=\d)/g, '$1점'], [/AI/g, '에이아이'], ...[...'영일이삼사오육칠팔구'].map((ch, d): [RegExp, string] => [new RegExp(String(d), 'g'), ch])]
export function koreanSize(text: string): Size {
  const blocks = [...READ.reduce((t, [a, b]) => t.replace(a, b), text)].map((ch) => ch.charCodeAt(0) - 0xac00).filter((n) => n >= 0 && n <= 11171)
  // ㅇ at the start is silent; ㅑ ㅕ ㅛ ㅠ ㅘ ㅝ ㅢ … are a glide and a vowel.
  const sounds = (n: number) => (Math.floor(n / 588) === 11 ? 0 : 1) + ([2, 3, 6, 7, 9, 10, 11, 12, 14, 15, 16, 17, 19].includes(Math.floor((n % 588) / 28)) ? 2 : 1) + (n % 28 ? 1 : 0)
  return { syllables: blocks.length, sounds: blocks.reduce((sum, n) => sum + sounds(n), 0) }
}
export function luyanSize(text: string): Size {
  return total(tokenize(text).toks.map((t) => (t.syls ? { syllables: t.syls.length, sounds: t.syls.reduce((n, s) => n + (isOpen(s) ? 2 : 3), 0) } : koreanSize(t.text))))
}
// Other languages: the sounds written out in texts.tsv, one character each, a space between syllables.
const spelledSize = (ipa: string): Size => ({ syllables: ipa.split(' ').length, sounds: [...ipa.replace(/ /g, '')].length })

export interface Sample {
  title: string
  language: string
  text: string
  size: Size
}
// texts.tsv: 글 <tab> 언어 <tab> 적은 것 <tab> 소리 (루얀·한국어는 비움)
export function samples(): Sample[] {
  return readFileSync(join(ROOT, 'texts.tsv'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#') && !l.startsWith('글\t')).map((l) => {
    const [title, language, text, ipa] = l.split('\t')
    return { title, language, text, size: language === '루얀' ? luyanSize(text) : language === '한국어' ? koreanSize(text) : spelledSize(ipa) }
  })
}
export function examplesSize(group?: string): { luyan: Size; korean: Size; count: number } {
  const list = examples().filter((e) => !group || e.group === group)
  return { luyan: total(list.map((e) => luyanSize(e.luyan))), korean: total(list.map((e) => koreanSize(e.ko))), count: list.length }
}

// ── slips of the ear ──

export interface Slips {
  heard: number // ways to hear one sound of the texts wrong
  missed: number // of those, how many still make a sentence — a different one, and nobody notices
}
// Every way to hear one sound of a syllable wrong.
export function misheard(s: Syl): { wrong: Syl; slip: [part: Part, said: string, heard: string] }[] {
  return ([['o', ONSETS], ['v', VOWELS], ['c', s.c ? CODAS : []]] as [Part, string[]][]).flatMap(([part, all]) =>
    all.filter((x) => x !== s[part]).map((x) => ({ wrong: { ...s, [part]: x }, slip: [part, s[part], x] as [Part, string, string] })).filter(({ wrong }) => isValid(wrong)))
}
// The texts heard with one mistake, every way there is: a sound taken for another (a similar one,
// one that is mixed up in noise, any), a final sound missed, a whole syllable missed.
export function slips(texts: string[]): Record<'similar' | 'noisy' | 'any' | 'final' | 'syllable', Slips> {
  const none = (): Slips => ({ heard: 0, missed: 0 })
  const out = { similar: none(), noisy: none(), any: none(), final: none(), syllable: none() }
  for (const text of texts) {
    const chars = [...text]
    let quoted = false
    for (const [i, ch] of chars.entries()) {
      if (ch === '"') quoted = !quoted
      const s = quoted ? null : fromBlock(ch)
      if (!s) continue
      const passes = (heard: string[]) => (parse(heard.join('')).problems.length ? 0 : 1)
      const count = (kind: keyof typeof out, missed: number) => {
        out[kind].heard++
        out[kind].missed += missed
      }
      for (const { wrong, slip } of misheard(s)) {
        const missed = passes(chars.with(i, toBlock(wrong)))
        count('any', missed)
        if (isIn(NOISY, slip)) count('noisy', missed)
        if (isIn(SIMILAR, slip)) count('similar', missed)
      }
      if (s.c) count('final', passes(chars.with(i, toBlock({ ...s, c: '' }))))
      count('syllable', passes(chars.toSpliced(i, 1)))
    }
  }
  return out
}

// ── what an AI could do after reading llms.txt and nothing else (every question and answer: ai-test.tsv) ──

export interface AiTest {
  lang: string // the language the test was given in
  model: string
  read: string
  write: string
  caught: string // words with one wrong sound that were pointed out
  calm: string // correct sentences that were left alone
}
export function aiTest(): AiTest[] {
  const rows = readFileSync(join(ROOT, 'ai-test.tsv'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).slice(1).map((l) => l.split('\t'))
  const runs = Map.groupBy(rows, ([lang, model]) => `${lang}\t${model}`)
  return [...runs].map(([run, all]) => {
    const [lang, model] = run.split('\t')
    const score = (part: string, clean?: boolean) => {
      const some = all.filter(([, , id, , gold]) => part.includes(id[0]) && (clean === undefined || clean === ['맞음', 'fine'].includes(gold)))
      return `${some.filter((r) => r[6] !== 'X').length}/${some.length}`
    }
    return { lang, model, read: score('가A'), write: score('나B'), caught: score('다C', false), calm: score('다C', true) }
  })
}

// ── the numbers by name, for the documentation ({{#name}} in tools/*.tpl.md) ──

let cache: Record<string, string> | null = null
export function numbers(): Record<string, string> {
  if (cache) return cache
  const lex = loadLexicon()
  const short = lex.filter((e) => e.syls?.length === 1).length
  const e = examplesSize()
  const daily = examplesSize('하루하루')
  const s = slips(examples().map((x) => x.luyan))
  const percent = (x: Slips) => `${Math.round((x.missed / x.heard) * 100)}%`
  cache = {
    뜻말: String(lex.length), 짧은말: String(short), 긴말: String(lex.length - short), 문법말: String(PARTICLES.length), 겹말: String(loadCompounds().length), 예문: String(e.count),
    루얀음절: String(e.luyan.syllables), 한국어음절: String(e.korean.syllables), 음절비: (e.luyan.syllables / e.korean.syllables).toFixed(2),
    루얀소리: String(e.luyan.sounds), 한국어소리: String(e.korean.sounds), 소리비: (e.luyan.sounds / e.korean.sounds).toFixed(2),
    하루소리비: (daily.luyan.sounds / daily.korean.sounds).toFixed(1),
    비슷한소리: percent(s.similar), 시끄러운소리: percent(s.noisy), 아무소리: percent(s.any), 받침놓침: percent(s.final), 음절놓침: percent(s.syllable),
    ...Object.fromEntries(aiTest().flatMap((x) => [['읽기', x.read], ['쓰기', x.write], ['짚기', x.caught], ['의심', x.calm]].map(([k, v]) => [`${x.lang} ${x.model} ${k}`, v]))),
    ...Object.fromEntries(samples().map((x) => [`${x.title} ${x.language}`, String(x.size.sounds)])),
  }
  return cache
}
