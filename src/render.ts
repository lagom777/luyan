// Interlinear glosses and structure trees, in the Hangul reading with Korean labels.

import { type Lang, P, byGloss } from './words.ts'
import type { Body, Clause, Comp, NP, Pred, Sentence, Tok } from './parser.ts'

const EVIDENCE: Record<string, string> = {
  직접: '직접 앎', 추론: '추론', 전언: '사람에게 들음', 'AI·기록': 'AI·기록 출처', 짐작: '짐작',
}
const ROLE: Record<string, string> = {
  le: '~에게/로', la: '~에서', ni: '~부터/보다', no: '~로/와', yu: '~에 대해', wo: '~위해', lu: '~처럼',
}
const CLAUSE: Record<string, string> = { wa: '내용절', bo: '조건', pu: '이유' }
const GAP = { subject: '주어', object: '목적어', resumptive: '대명사' }

export function gloss(t: Tok, lang: Lang = 'ko'): string {
  if (t.particle) return lang === 'en' ? `[${t.particle.en.split(' — ')[0]}]` : t.particle.gloss
  if (t.entry) return lang === 'en' ? t.entry.glossEn : t.entry.gloss
  return t.text
}
// A word as it is read: in Hangul for Korean readers, in letters for everyone else.
export const reading = (t: Tok, lang: Lang) => (lang === 'en' ? t.w : t.text)

function width(s: string): number {
  let w = 0
  for (const ch of s) {
    const cp = ch.codePointAt(0)!
    w += (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xff00 && cp <= 0xff60) || cp >= 0x1f300 ? 2 : 1
  }
  return w
}
const pad = (s: string, n: number) => s + ' '.repeat(Math.max(0, n - width(s)))
const bare = (s: string) => s.replace(/[[\]]/g, '')

// Two aligned lines: the words, and what each one means.
export function interlinear(toks: Tok[], max = 78, lang: Lang = 'ko'): string {
  const lines: string[] = []
  let top = ''
  let bottom = ''
  for (const t of toks) {
    const [r, g] = [reading(t, lang), gloss(t, lang)]
    const w = Math.max(width(r), width(g)) + 2
    if (top && width(top) + w > max) {
      lines.push(top.trimEnd(), bottom.trimEnd(), '')
      top = bottom = ''
    }
    top += pad(r, w)
    bottom += pad(g, w)
  }
  if (top) lines.push(top.trimEnd(), bottom.trimEnd())
  return lines.join('\n')
}

const words = (ts: Tok[]) => ts.map((t) => t.text).join(' ')
const glosses = (ts: Tok[]) => ts.map((t) => gloss(t)).join(' ')

export function npText(np: NP): string {
  let s = `${words([np.head, ...np.mods])} (${glosses([np.head, ...np.mods])})`
  if (np.of) s += ` ${P('ye')} ${npText(np.of)}`
  if (np.rel) s += ` ${P('we')} [${clauseText(np.rel.clause)}; 빈자리=${GAP[np.rel.gap]}]`
  if (np.coord) s += ` ${np.coord.op.text} ${npText(np.coord.np)}`
  return s
}

function predText(p: Pred): string {
  const tam = bare(p.tam.particle!.gloss)
  let s = `${p.tam.text}${p.neg ? ' ' + P('ma') : ''}${p.verb ? ' ' + words([p.verb.head, ...p.verb.mods]) : ''} (${tam}${p.neg ? '·부정' : ''}${p.verb ? ' · ' + glosses([p.verb.head, ...p.verb.mods]) : ''})`
  if (p.verb?.of) s += ` ${P('ye')} ${npText(p.verb.of)}`
  for (const c of p.comps) s += ` ${compText(c)}`
  if (p.next) s += ` ${p.next.op.text} ${predText(p.next.pred)}`
  return s
}

function clauseText(c: Clause): string {
  return `${c.subject ? npText(c.subject) + ' ' : ''}${predText(c.pred)}`
}

function compText(c: Comp): string {
  if (c.kind === 'object') return `${P('ya')} ${npText(c.np)}`
  if (c.kind === 'relation') return `${c.particle.text} ${npText(c.np)}`
  return `${c.conj.text} […]`
}

function frameLabel(f: Tok): string {
  const p = f.particle!
  return `${p.act}${p.evidence ? ' · ' + EVIDENCE[p.evidence] : ''} (${f.text})`
}

export function tree(s: Sentence, indent = ''): string[] {
  const out = [`${indent}${frameLabel(s.frame)}`]
  const i2 = indent + '  '
  if (s.connector) out.push(`${i2}${pad('연결', 10)}${s.connector.text} (${bare(gloss(s.connector))})`)
  out.push(...bodyLines(s.body, i2, s.frame))
  return out
}

function bodyLines(b: Body, ind: string, frame?: Tok): string[] {
  if (b.kind === 'sentence') return tree(b.sentence, ind)
  const out: string[] = []
  for (const f of b.fronts) out.push(...compLines(f, ind, '앞에 둔 '))
  if (b.kind === 'np') {
    out.push(`${ind}${pad('명사구', 10)}${npText(b.np)}`)
    return out
  }
  const implied = frame?.particle?.subject
  if (b.clause.subject) out.push(`${ind}${pad('주어', 10)}${npText(b.clause.subject)}`)
  else if (implied) out.push(`${ind}${pad('주어', 10)}(생략 → ${byGloss(implied)?.h ?? implied})`)
  out.push(...predLines(b.clause.pred, ind))
  return out
}

function predLines(p: Pred, ind: string, label = '술어'): string[] {
  const tam = bare(p.tam.particle!.gloss)
  const head = p.verb ? `${words([p.verb.head, ...p.verb.mods])} (${glosses([p.verb.head, ...p.verb.mods])})` : '(앞 술어를 받음)'
  const out = [`${ind}${pad(label, 10)}${p.tam.text}${p.neg ? ' ' + P('ma') : ''} ${head} — ${tam}${p.neg ? ', 부정' : ''}`]
  if (p.verb?.of) out.push(`${ind}  ${pad(`~의(${P('ye')})`, 12)}${npText(p.verb.of)}`)
  for (const c of p.comps) out.push(...compLines(c, ind + '  '))
  if (p.next) out.push(...predLines(p.next.pred, ind, `${p.next.op.text} 술어`))
  return out
}

function compLines(c: Comp, ind: string, prefix = ''): string[] {
  if (c.kind === 'object') return [`${ind}${pad(prefix + '목적어', 12)}${npText(c.np)}`]
  if (c.kind === 'relation') return [`${ind}${pad(prefix + `${ROLE[c.particle.w]}(${c.particle.text})`, 12)}${npText(c.np)}`]
  return [`${ind}${prefix}${CLAUSE[c.conj.w]}(${c.conj.text})`, ...bodyLines(c.body, ind + '  ')]
}

// A plain object view of a sentence, for programs and AIs.
export function toJSON(s: Sentence): unknown {
  const tok = (t: Tok) => ({ word: t.text, gloss: gloss(t), ...(t.kind === 'quote' ? { kind: '이름' } : {}) })
  const np = (n: NP): unknown => ({
    head: tok(n.head),
    ...(n.mods.length ? { modifiers: n.mods.map(tok) } : {}),
    ...(n.of ? { of: np(n.of) } : {}),
    ...(n.rel ? { relative: { gap: GAP[n.rel.gap], ...clause(n.rel.clause) } } : {}),
    ...(n.coord ? { [n.coord.op.particle!.kind]: np(n.coord.np) } : {}),
  })
  const comp = (c: Comp): unknown =>
    c.kind === 'object' ? { role: '목적어', np: np(c.np) }
    : c.kind === 'relation' ? { role: c.particle.particle!.ko, particle: c.particle.text, np: np(c.np) }
    : { clause: CLAUSE[c.conj.w], body: body(c.body) }
  const pred = (p: Pred): unknown => ({
    tense: p.tam.particle!.ko,
    ...(p.neg ? { negated: true } : {}),
    ...(p.verb ? { verb: [p.verb.head, ...p.verb.mods].map(tok), ...(p.verb.of ? { of: np(p.verb.of) } : {}) } : { verb: null }),
    ...(p.comps.length ? { complements: p.comps.map(comp) } : {}),
    ...(p.next ? { [p.next.op.particle!.kind]: pred(p.next.pred) } : {}),
  })
  const clause = (c: Clause) => ({ ...(c.subject ? { subject: np(c.subject) } : {}), predicate: pred(c.pred) })
  const body = (b: Body): unknown =>
    b.kind === 'sentence' ? sentence(b.sentence)
    : { ...(b.fronts.length ? { fronted: b.fronts.map(comp) } : {}), ...(b.kind === 'np' ? { np: np(b.np) } : clause(b.clause)) }
  const sentence = (x: Sentence): unknown => {
    const f = x.frame.particle!
    return { frame: x.frame.text, act: f.act, ...(f.evidence ? { evidence: f.evidence } : {}), ...(x.connector ? { connector: x.connector.text } : {}), ...(body(x.body) as object) }
  }
  return sentence(s)
}
