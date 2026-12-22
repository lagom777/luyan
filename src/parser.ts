// Parser. A single left-to-right pass with no backtracking finds the one structure of every
// sentence: syllables split into words in only one way, grammar words are a closed table, every
// predicate starts with a tense word, every role is marked, and a frame word can only start a
// sentence. Input is the Hangul reading or letters, with or without spaces between words; names and
// foreign words go in quotes.

import { type Syl, fromBlock, isHead, isOpen, roman, syllabify, toBlock } from './phonology.ts'
import { type Entry, type Kind, type Particle, HEAD_FIELD, KIND_KO, PARTICLE, PARTICLES, byGloss, eul, eun, ieyo, lexicon, loadCompounds } from './words.ts'
import { SIMILAR, confusable, distance } from './lexcheck.ts'

export type TokKind = Kind | 'word' | 'quote'

export interface Tok {
  text: string // as displayed (Hangul reading, or the quoted name)
  w: string // letters
  kind: TokKind
  s: number
  e: number
  syls?: Syl[] // one block each
  particle?: Particle
  entry?: Entry
}

export interface Problem {
  message: string
  s: number
  e: number
  fix?: string
  warning?: boolean
}

export interface NP {
  head: Tok
  mods: Tok[]
  of?: NP
  rel?: RelClause
  coord?: { op: Tok; np: NP }
}

export interface RelClause {
  clause: Clause
  gap: 'subject' | 'object' | 'resumptive'
}

export type Comp = { kind: 'object'; np: NP } | { kind: 'relation'; particle: Tok; np: NP } | { kind: 'clause'; conj: Tok; body: Body }

export interface Pred {
  tam: Tok
  neg: boolean
  verb?: { head: Tok; mods: Tok[]; of?: NP }
  comps: Comp[]
  next?: { op: Tok; pred: Pred }
}

export interface Clause {
  subject?: NP
  pred: Pred
}

export type Body =
  | { kind: 'clause'; fronts: Comp[]; clause: Clause }
  | { kind: 'np'; fronts: Comp[]; np: NP }
  | { kind: 'sentence'; sentence: Sentence }

export interface Sentence {
  frame: Tok
  connector?: Tok
  body: Body
  s: number
  e: number
}

const NP_START = new Set<TokKind>(['word', 'quote'])
const LETTERS = '루얀 소리: 첫소리 ㅍ ㅂ ㅌ ㄷ ㅋ ㄱ ㅊ ㅈ ㅅ ㅎ ㅁ ㄴ ㄹ (그리고 야 예 요 유 · 와 웨 위 워), 모음 ㅏ ㅔ ㅣ ㅗ ㅜ, 받침 ㄱ ㄴ ㅅ ㄹ ㅁ ㅂ ㅇ'
const bare = (s: string) => s.replace(/[[\]]/g, '')
// A grammar word by its letters or a root by its meaning, as Hangul — for messages.
const W = (x: string) => PARTICLE.get(x)?.h ?? byGloss(x)?.h ?? x
const TENSES = () => PARTICLES.filter((p) => p.kind === 'tam').map((p) => `${p.h}(${bare(p.gloss)})`).join(' ')

// ── tokens ──

// A Korean word typed by mistake: 물 and 먹다 → their roots, 식당 → its compound.
function fromKorean(raw: string): string | undefined {
  const stem = raw.replace(/다$/, '')
  const hit = (ko: string) => ko.split(/[;,]\s*/).map((m) => m.replace(/\(.*?\)/g, '').trim()).some((m) => m === raw || (m.endsWith('다') && m.slice(0, -1) === stem))
  for (const e of lexicon().values()) if (hit(e.ko)) return `${eun(`"${raw}"`)} 루얀으로 ${ieyo(`"${e.h}"`)} (${e.ko})`
  for (const c of loadCompounds()) if (hit(c.ko)) return `${eun(`"${raw}"`)} 루얀으로 ${ieyo(`"${c.h}"`)} (${c.ko})`
  for (const p of PARTICLES) if (bare(p.gloss) === raw || p.ko.split(/[,(]\s*/)[0].trim() === raw) return `${eun(`"${raw}"`)} 루얀으로 ${ieyo(`"${p.h}"`)} (${p.ko})`
  return undefined
}

// Up to three words the speaker may have said instead: at most one sound away, likeliest first.
function nearest(syls: Syl[]): string | undefined {
  const all = [...PARTICLES.map((p) => ({ h: p.h, gloss: bare(p.gloss), syls: [p.syl] })), ...[...lexicon().values()].map((e) => ({ h: e.h, gloss: e.gloss, syls: e.syls! }))]
  const near = all.map((x) => ({ x, d: distance(syls, x.syls), easy: confusable(syls, x.syls, SIMILAR) })).filter(({ d }) => d <= 1).sort((a, b) => a.d - b.d || +!!b.easy - +!!a.easy).slice(0, 3)
  return near.length ? `혹시 ${near.map(({ x }) => `"${x.h}"(${x.gloss})`).join(', ')}?` : undefined
}

// Syllables → words. A grammar word stands alone, a closed syllable is a root, and a head takes the
// closed syllable after it.
function words(syls: (Syl | null)[]): { syls: (Syl | null)[]; at: number }[] {
  const out: { syls: (Syl | null)[]; at: number }[] = []
  for (let i = 0; i < syls.length; i++) {
    const [s, next] = [syls[i], syls[i + 1]]
    const pair = s && isHead(s) && next && !isOpen(next)
    out.push({ syls: pair ? [s, next] : [s], at: i })
    if (pair) i++
  }
  return out
}

export function tokenize(text: string): { toks: Tok[]; problems: Problem[] } {
  const toks: Tok[] = []
  const problems: Problem[] = []
  const lex = lexicon()
  const re = /"[^"]*"|“[^”]*”|「[^」]*」|[가-힣]+|[A-Za-z]+|[.,!?;:…·-]+|\s+|[0-9]+|./gsu
  for (const m of text.matchAll(re)) {
    const raw = m[0]
    const s = m.index!
    const e = s + raw.length
    if (/^\s+$/.test(raw) || /^[.,!?;:…·-]+$/.test(raw)) continue
    if (/^["“「]/.test(raw)) {
      toks.push({ text: raw, w: raw, kind: 'quote', s, e })
      continue
    }
    if (/^[0-9]+$/.test(raw)) {
      problems.push({ message: '숫자도 낱말로 쓴다', s, e, fix: `${[...raw].map((d) => byGloss(d)?.h ?? d).join(' ')}(으)로 쓰세요` })
      continue
    }
    const hangul = /^[가-힣]/.test(raw)
    if (!hangul && !/^[A-Za-z]/.test(raw)) {
      problems.push({ message: `${eun(`"${raw}"`)} 루얀 글자가 아니다`, s, e, fix: /[ㄱ-ㆎ]/.test(raw) ? '자음·모음을 따로 쓰지 말고 한 글자로 모아 쓰세요 (멜, 사)' : LETTERS })
      continue
    }
    const syls: (Syl | null)[] | null = hangul ? [...raw].map(fromBlock) : syllabify(raw.toLowerCase())
    const run = words(syls ?? [])
    const letters = (w: (Syl | null)[]) => w.map((x) => (x ? roman(x) : '?')).join('')
    if (!syls || run.some((w) => !PARTICLE.has(letters(w.syls)) && !lex.has(letters(w.syls)))) {
      const korean = hangul ? fromKorean(raw) : undefined
      if (korean || !syls) {
        problems.push({ message: hangul ? `"${raw}"에 루얀에 없는 낱말이 있다` : `${eun(`"${raw}"`)} 루얀 소리로 나눌 수 없다`, s, e, fix: korean ?? LETTERS })
        continue
      }
    }
    for (const word of run) {
      const at = hangul ? { s: s + word.at, e: s + word.at + word.syls.length } : { s, e }
      if (word.syls[0] === null) {
        const ch = raw[word.at]
        problems.push({ message: `${eun(`"${ch}"`)} 루얀 소리가 아니다`, ...at, fix: fromKorean(ch) ?? LETTERS })
        continue
      }
      const ss = word.syls as Syl[]
      const w = letters(ss)
      const h = ss.map(toBlock).join('')
      const particle = PARTICLE.get(w)
      const entry = lex.get(w)
      const head = HEAD_FIELD.get(roman(ss[0]))
      if (particle) toks.push({ text: h, w, kind: particle.kind, ...at, syls: ss, particle })
      else if (entry) toks.push({ text: h, w, kind: 'word', ...at, syls: ss, entry })
      else if (isOpen(ss.at(-1)!)) problems.push({ message: head ? `${eun(`"${h}"`)} 갈래 머리(${head})라서 뒤에 받침 있는 음절이 붙어야 한다` : `${eun(`"${h}"`)} 쓰이지 않는 음절이다 — 받침 없는 음절은 문법말이나 갈래 머리다`, ...at, fix: head ? `두 음절 낱말은 붙여 쓰세요: ${[...lex.values()].find((x) => x.field === head && x.syls!.length === 2)!.h}` : nearest(ss) })
      else problems.push({ message: `${eun(`"${h}"`)} 루얀 낱말이 아니다`, ...at, fix: nearest(ss) ?? '이름이나 외래어는 따옴표 안에 쓰세요: "민수". 낱말은 `루얀 사전 <말>`로 찾을 수 있어요' })
    }
  }
  return { toks, problems }
}

// ── parser ──

class Parser {
  toks: Tok[]
  i = 0
  problems: Problem[]
  constructor(toks: Tok[], problems: Problem[]) {
    this.toks = toks
    this.problems = problems
  }
  peek(o = 0): Tok | undefined {
    return this.toks[this.i + o]
  }
  is(kind: TokKind, o = 0): boolean {
    return this.peek(o)?.kind === kind
  }
  next(): Tok {
    return this.toks[this.i++]
  }
  startsNP(o = 0): boolean {
    const t = this.peek(o)
    return !!t && NP_START.has(t.kind)
  }
  fail(message: string, at: Tok | undefined, fix?: string): never {
    const t = at ?? this.toks[this.toks.length - 1]
    throw { problem: { message, s: t ? t.s : 0, e: t ? t.e : 0, fix } satisfies Problem }
  }

  text(): Sentence[] {
    const out: Sentence[] = []
    while (this.peek()) {
      if (!this.is('frame')) {
        const t = this.next()
        this.problems.push({ message: `문장은 틀말로 시작해야 한다 (첫 낱말: "${t.text}")`, s: t.s, e: t.e, fix: `${W('sa')}(진술) ${W('ka')}(질문) ${W('gi')}(부탁) ${W('go')}(지시) ${W('hi')}(약속) ${W('ku')}(권유) ${W('ho')}(감탄) 중 하나로 시작하세요` })
        while (this.peek() && !this.is('frame')) this.next()
        continue
      }
      const start = this.i
      try {
        const s = this.sentence()
        const t = this.peek()
        if (t && !this.is('frame')) this.fail(`"${t.text}"(${describe(t)}): 여기 올 수 없다 — 문장은 이미 끝났다`, t, this.hint(t))
        out.push(s)
      } catch (x) {
        const p = (x as { problem?: Problem }).problem
        if (!p) throw x
        this.problems.push(p)
        if (this.i <= start) this.i = start + 1
        while (this.peek() && !this.is('frame')) this.next()
      }
    }
    return out
  }

  hint(t: Tok): string | undefined {
    if (t.kind === 'obj' || t.kind === 'rel') return `술어 앞에는 때말이 꼭 와야 한다: ${TENSES()}`
    if (t.kind === 'end') return `${eun(W('mu'))} ${W('wa')}·${W('bo')}·${W('pu')}·${W('we')} 절이나, 주어 앞으로 옮긴 말을 닫을 때만 쓴다`
    if (t.kind === 'neg') return `${eun(W('ma'))} 때말 바로 뒤에 온다: ${W('ta')} ${W('ma')} …`
    if (t.kind === 'and' || t.kind === 'or' || t.kind === 'but') return `새 문장을 이으려면 다음 틀말 바로 뒤에 쓰세요(${W('sa')} ${t.text} ${W('나')} …). 술어를 하나 더 이으려면 때말을 붙이세요(${t.text} ${W('di')} …)`
    if (NP_START.has(t.kind)) return `목적어 앞에는 ${W('ya')}, 장소·때·상대 앞에는 관계말(${W('la')}·${W('le')}·${W('ni')}·${W('no')} …)이 필요하다`
    return undefined
  }

  sentence(): Sentence {
    const frame = this.next()
    const connector = this.is('and') || this.is('but') ? this.next() : undefined
    const body = this.body()
    return { frame, connector, body, s: frame.s, e: this.toks[this.i - 1].e }
  }

  body(): Body {
    const fronts: Comp[] = []
    while (this.is('rel') || this.is('conj')) {
      const t = this.next()
      if (t.kind === 'rel') fronts.push({ kind: 'relation', particle: t, np: this.np() })
      else fronts.push({ kind: 'clause', conj: t, body: this.subBody(t, false) })
      if (!this.is('end')) this.fail(`주어 앞으로 옮긴 말은 ${W('mu')}로 닫아야 한다`, this.peek(), `${t.text} … ${W('mu')} 처럼 끝에 ${eul(W('mu'))} 붙이세요`)
      this.next()
    }
    if (this.is('tam')) return { kind: 'clause', fronts, clause: { pred: this.pred() } }
    if (this.startsNP()) {
      const np = this.np()
      if (this.is('tam')) return { kind: 'clause', fronts, clause: { subject: np, pred: this.pred() } }
      return { kind: 'np', fronts, np }
    }
    const t = this.peek()
    this.fail(t ? `주어나 때말이 와야 할 자리다: "${t.text}"(${describe(t)})` : '틀말 뒤에 아무 말도 없다', t, t ? this.hint(t) : `하고 싶은 말을 이어 쓰세요: ${W('sa')} ${W('나')} ${W('ta')} ${W('기쁜')} (나는 기쁘다)`)
  }

  // After a clause word. The content-clause word followed by a frame embeds a whole utterance
  // (a quote, a question, a request) together with its own source.
  subBody(conj: Tok, closeable = true): Body {
    let body: Body
    if (conj.w === 'wa' && this.is('frame')) body = { kind: 'sentence', sentence: this.sentence() }
    else body = this.body()
    if (closeable && this.is('end')) this.next()
    return body
  }

  pred(): Pred {
    const tam = this.next()
    const neg = this.is('neg')
    if (neg) this.next()
    let verb: Pred['verb']
    if (this.startsNP()) {
      const head = this.next()
      const mods: Tok[] = []
      while (this.startsNP()) mods.push(this.next())
      verb = { head, mods }
      if (this.is('of')) {
        this.next()
        verb.of = this.np()
      }
    }
    const comps: Comp[] = []
    for (;;) {
      if (this.is('obj')) {
        const t = this.next()
        if (!this.startsNP()) this.fail(`${t.text} 뒤에는 목적어가 와야 한다`, this.peek())
        comps.push({ kind: 'object', np: this.np() })
      } else if (this.is('rel')) {
        const particle = this.next()
        if (!this.startsNP()) this.fail(`${particle.text} 뒤에는 명사구가 와야 한다`, this.peek())
        comps.push({ kind: 'relation', particle, np: this.np() })
      } else if (this.is('conj')) {
        const conj = this.next()
        comps.push({ kind: 'clause', conj, body: this.subBody(conj) })
      } else break
    }
    const pred: Pred = { tam, neg, verb, comps }
    if ((this.is('and') || this.is('or') || this.is('but')) && this.is('tam', 1)) {
      const op = this.next()
      pred.next = { op, pred: this.pred() }
    }
    return pred
  }

  np(): NP {
    if (!this.startsNP()) this.fail('명사구가 와야 할 자리다', this.peek())
    const head = this.next()
    const mods: Tok[] = []
    while (this.startsNP()) mods.push(this.next())
    const np: NP = { head, mods }
    if (this.is('of')) {
      const t = this.next()
      if (!this.startsNP()) this.fail(`${t.text} 뒤에는 명사구가 와야 한다`, this.peek())
      np.of = this.np()
    }
    if (this.is('relcl')) {
      const t = this.next()
      np.rel = this.relClause(t)
    }
    if ((this.is('and') || this.is('or')) && this.startsNP(1)) {
      const op = this.next()
      np.coord = { op, np: this.np() }
    }
    return np
  }

  // The noun is the subject of a relative clause that has none; otherwise its missing object.
  relClause(t: Tok): RelClause {
    let rel: RelClause
    if (this.is('tam')) rel = { clause: { pred: this.pred() }, gap: 'subject' }
    else if (this.startsNP()) {
      const subject = this.np()
      if (!this.is('tam')) this.fail(`${t.text} 절에는 술어(때말 + 낱말)가 있어야 한다`, this.peek())
      const pred = this.pred()
      rel = { clause: { subject, pred }, gap: pred.comps.some((c) => c.kind === 'object') ? 'resumptive' : 'object' }
    } else this.fail(`${t.text} 뒤에는 절이 와야 한다`, this.peek())
    if (this.is('end')) this.next()
    return rel
  }
}

export function describe(t: Tok): string {
  if (t.particle) return t.particle.ko
  if (t.entry) return t.entry.gloss
  return t.kind === 'quote' ? '이름' : KIND_KO[t.kind as Kind]
}

export interface Parsed {
  text: string
  toks: Tok[]
  sentences: Sentence[]
  problems: Problem[]
}

export function parse(text: string): Parsed {
  const { toks, problems } = tokenize(text)
  // Unknown words would only cause follow-on errors; fix the words first.
  if (problems.some((x) => !x.warning)) return { text, toks, sentences: [], problems }
  const p = new Parser(toks, problems)
  const sentences = p.text()
  return { text, toks, sentences, problems }
}
