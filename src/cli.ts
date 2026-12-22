// The `루얀` command: analyse sentences, look up and coin words, check the vocabulary and the
// example corpus, draw text in the Luyan script, and build the font and the introduction page.

import { readFileSync } from 'node:fs'
import { parse, tokenize, type Parsed } from './parser.ts'
import { interlinear, toJSON, tree } from './render.ts'
import { type Syl, fromBlock, roman, toHangul, toRoman } from './phonology.ts'
import { candidates, checkLexicon } from './lexcheck.ts'
import { HEADS, HEAD_FIELD, KIND_KO, PARTICLES, compose as T, loadCompounds, loadLexicon } from './words.ts'
import { type Size, type Slips, examplesSize, samples, slips } from './measure.ts'
import { aiReference, examples } from './llms.ts'
import { textSVG } from './glyph.ts'
import { introPage } from './page.ts'
import { buildFont } from './font.ts'

const HELP = `루얀 — AI 시대에 사람끼리, 사람과 AI가 오해 없이 통하도록 새로 지은 언어 (${T('lu 무엇')} = 어떻게?)

  루얀 "${T('sa 나 di 먹다 ya 과일')}"        문장 분석: 낱말별 뜻 + 구조 (붙여 써도 된다: ${T('sa 나 di 먹다 ya 과일').replace(/ /g, '')})
  루얀 분석 "…" [--json]             위와 같음 (--json: 구조를 JSON으로)
  루얀 사전 <말>                     사전 찾기 (루얀 낱말이나 한국어 뜻으로)
  루얀 글자 "…" > 글.svg             루얀 글자로 쓴 그림(SVG) 만들기
  루얀 글꼴 > 루얀.ttf               글꼴 만들기 — 한글 읽기나 로마자로 친 글이 루얀 글자로 보인다
  루얀 소개 > index.html             글자표·문법말 표·예문이 든 소개 페이지 만들기 (영어: 루얀 소개 영어 > en/index.html)
  루얀 검사                          낱말 규칙 검사 + 예문 전체 분석
  루얀 통계                          길이(다른 언어와)와 잘못 듣기 재기
  루얀 새말 <분야> <뜻>              새 뜻말로 쓸 수 있는 말 추천 (규칙을 지키는 것만, 소리가 먼 것부터)
  루얀 설명서                        AI에게 줄 설명서 출력 (llms.txt를 만드는 명령)
  루얀 로마자 "…" / 루얀 한글 "…"    한글 읽기와 로마자 표기를 서로 바꾸기

텍스트를 주지 않으면 표준 입력에서 읽는다.`

const out = (s: string) => process.stdout.write(s + '\n')
const color = !!process.stdout.isTTY && !process.env.NO_COLOR
const c = (code: string, s: string) => (color ? `\x1b[${code}m${s}\x1b[0m` : s)
const width = (s: string) => [...s].reduce((n, ch) => n + (/[가-힣]/.test(ch) ? 2 : 1), 0)
const pad = (s: string, n: number) => s + ' '.repeat(Math.max(1, n - width(s)))

function readInput(args: string[]): string {
  if (args.length) return args.join(' ')
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

function report(p: { text: string; problems: Parsed['problems'] }): boolean {
  let ok = true
  for (const pr of p.problems) {
    if (!pr.warning) ok = false
    const before = p.text.slice(0, pr.s).split('\n')
    const where = `${before.length}:${before[before.length - 1].length + 1}`
    out(`${c(pr.warning ? '33' : '31', pr.warning ? '주의' : '오류')} ${where} ${pr.message}${pr.fix ? `\n     ${c('36', '→')} ${pr.fix}` : ''}`)
  }
  return ok
}

function cmdParse(text: string, json: boolean): number {
  const p = parse(text)
  if (json) {
    out(JSON.stringify({ sentences: p.sentences.map(toJSON), problems: p.problems }, null, 2))
    return p.problems.some((x) => !x.warning) ? 1 : 0
  }
  for (const s of p.sentences) {
    out(c('1', interlinear(p.toks.filter((t) => t.s >= s.s && t.e <= s.e))))
    out(tree(s).join('\n') + '\n')
  }
  return report(p) ? 0 : 1
}

function cmdDict(query: string): number {
  const q = query.trim()
  if (!q) {
    out('찾을 말을 주세요: 루얀 사전 물   /   루얀 사전 멜')
    return 1
  }
  const syls = [...q].map(fromBlock)
  const w = syls.every((x) => x) ? syls.map((x) => roman(x!)).join('') : q.toLowerCase()
  // Exact meanings first (물, 사랑); only when there are none, anything that contains the query.
  const parts = (ko: string) => ko.split(/[;,]\s*/).map((m) => m.replace(/\(.*?\)/g, '').trim())
  const search = (means: (ko: string) => boolean) => {
    const hits: string[] = []
    if (HEAD_FIELD.has(w)) hits.push(`${c('1', pad(toHangul(w), 8))}${pad(w, 8)}[갈래 머리] ${HEAD_FIELD.get(w)}`)
    for (const p of PARTICLES) if (p.w === w || means(p.ko) || means(p.gloss.replace(/[[\]]/g, ''))) hits.push(`${c('1', pad(p.h, 8))}${pad(p.w, 8)}[${KIND_KO[p.kind]}] ${p.ko}`)
    for (const e of loadLexicon()) if (e.w === w || means(e.ko)) hits.push(`${c('1', pad(e.h, 8))}${pad(e.w, 8)}${e.ko} ${c('2', `· ${e.field}`)}`)
    for (const k of loadCompounds()) if (k.ws.includes(w) || means(k.ko)) hits.push(`${c('1', pad(k.h, 8))}${pad('', 8)}${k.ko} ${c('2', '· 겹말')}`)
    return hits
  }
  let hits = search((ko) => parts(ko).some((m) => m === q || m === q + '다'))
  if (!hits.length) hits = search((ko) => ko.includes(q))
  out(hits.length ? hits.join('\n') : `"${q}"에 해당하는 말이 없다`)
  return hits.length ? 0 : 1
}

function cmdCheck(): number {
  const entries = loadLexicon()
  const compounds = loadCompounds()
  const issues = checkLexicon(entries, compounds)
  out(`뜻말 ${entries.length}개 · 문법말 ${PARTICLES.length}개 · 겹말 ${compounds.length}개 · 문제 ${issues.length}개`)
  for (const i of issues) out(`  ${c('31', i.kind)} ${i.word} (${i.line}번째 줄) ${i.message}`)
  const list = examples()
  let bad = 0
  for (const ex of list) {
    const p = parse(ex.luyan)
    const errors = p.problems.filter((x) => !x.warning)
    if (errors.length || !p.sentences.length) {
      bad++
      out(`  ${c('31', '예문')} examples.tsv ${ex.line}번째 줄: ${ex.luyan}`)
      for (const e of errors) out(`      ${e.message}${e.fix ? ` → ${e.fix}` : ''}`)
    }
  }
  out(`예문 ${list.length}개 중 ${list.length - bad}개 분석 성공`)
  return issues.length || bad ? 1 : 0
}

function cmdStats(): number {
  const size = (x: Size) => `${x.syllables}음절 ${x.sounds}소리`
  const ex = examplesSize()
  out('길이 — 소리 수(자음·모음 하나씩)가 말하는 시간에 더 가깝다')
  out(`  예문 ${ex.count}개: 루얀 ${size(ex.luyan)} · 한국어 ${size(ex.korean)} (음절 ${(ex.luyan.syllables / ex.korean.syllables).toFixed(2)}배, 소리 ${(ex.luyan.sounds / ex.korean.sounds).toFixed(2)}배)`)
  const list = samples()
  for (const title of new Set(list.map((x) => x.title))) out(`  ${title}: ${list.filter((x) => x.title === title).sort((a, b) => a.size.sounds - b.size.sounds).map((x) => `${x.language} ${size(x.size)}`).join(' · ')}`)
  const s = slips(examples().map((x) => x.luyan))
  const rate = (x: Slips) => `${((x.missed / x.heard) * 100).toFixed(1)}%  (${x.heard}가지 중 ${x.missed})`
  out('\n잘못 듣기 — 예문에서 한 군데를 잘못 들었을 때, 그래도 말이 되어 눈치채지 못하는 비율')
  out(`  비슷한 소리 (ㅍ/ㅂ, ㅔ/ㅣ, 받침 ㄴ/ㅁ …)            ${rate(s.similar)}`)
  out(`  시끄러우면 헷갈리는 소리까지 (ㅍ/ㅌ/ㅋ, ㅏ/ㅔ …)    ${rate(s.noisy)}`)
  out(`  아무 소리나                                        ${rate(s.any)}`)
  out(`  받침 하나를 놓침                                   ${rate(s.final)}`)
  out(`  음절 하나를 통째로 놓침                            ${rate(s.syllable)}`)
  return 0
}

function cmdGlyphs(text: string): number {
  const { toks, problems } = tokenize(text)
  if (!report({ text, problems })) return 1
  const items: (Syl[] | string | null)[] = []
  for (const t of toks) {
    if (t.kind === 'frame' && items.length) items.push(null)
    items.push(t.syls ?? t.text.slice(1, -1))
  }
  process.stdout.write(textSVG(items))
  return 0
}

function cmdCoin(field: string | undefined, ko: string): number {
  if (!field || !ko || !HEADS[field]) {
    out(`분야와 뜻을 주세요: 루얀 새말 자연 구름\n분야(머리): ${Object.entries(HEADS).map(([f, w]) => `${f}(${toHangul(w)})`).join(' ')}`)
    return 1
  }
  const list = candidates(field, ko, loadLexicon()).slice(0, 12)
  out(`"${ko}" (${field}) — 비슷한 소리의 낱말이 없고 같은 분야 낱말과 소리가 둘 이상 다른 말, 먼 것부터`)
  for (const x of list) out(`  ${c('1', x.h)}  ${pad(x.w, 8)}같은 분야와의 거리 ${x.gap}`)
  if (!list.length) out('  (남은 자리가 없다 — 분야를 나누거나 겹말로 만드세요)')
  return list.length ? 0 : 1
}

const COMMANDS: Record<string, string> = {
  분석: 'parse', parse: 'parse', 사전: 'dict', dict: 'dict', 검사: 'check', check: 'check', 통계: 'stats', stats: 'stats',
  설명서: 'llms', llms: 'llms', 로마자: 'latin', latin: 'latin', 한글: 'hangul', hangul: 'hangul', 글자: 'glyphs', glyphs: 'glyphs',
  소개: 'page', page: 'page', 글꼴: 'font', font: 'font', 새말: 'coin', coin: 'coin', 도움말: 'help', help: 'help', '--help': 'help',
}

function main(argv: string[]): number {
  const [first, ...rest] = argv
  const cmd = first === undefined ? 'help' : COMMANDS[first]
  const json = argv.includes('--json')
  const args = (cmd ? rest : argv).filter((a) => a !== '--json')
  switch (cmd) {
    case 'help':
      out(HELP)
      return 0
    case 'dict':
      return cmdDict(args.join(' '))
    case 'check':
      return cmdCheck()
    case 'stats':
      return cmdStats()
    case 'llms':
      process.stdout.write(aiReference())
      return 0
    case 'latin':
      out(toRoman(readInput(args)).trimEnd())
      return 0
    case 'hangul':
      out(toHangul(readInput(args).toLowerCase()).trimEnd())
      return 0
    case 'glyphs':
      return cmdGlyphs(readInput(args))
    case 'page':
      process.stdout.write(introPage(args[0] === '영어' || args[0] === 'en' ? 'en' : 'ko'))
      return 0
    case 'font':
      if (process.stdout.isTTY) {
        out('글꼴은 파일로 받으세요: 루얀 글꼴 > 루얀.ttf')
        return 1
      }
      process.stdout.write(buildFont())
      return 0
    case 'coin':
      return cmdCoin(args[0], args.slice(1).join(' '))
    default:
      return cmdParse(readInput(args), json)
  }
}

process.exitCode = main(process.argv.slice(2))
