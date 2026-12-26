import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { allSyllables, fromBlock, isHead, isOpen, isStandardBlock, roman, syllabify, toBlock, toHangul, toRoman } from '../src/phonology.ts'
import { HEADS, PARTICLES, ROOT, byGloss, compose as T, loadCompounds, loadLexicon, type Entry } from '../src/words.ts'
import { NOISY, SIMILAR, candidates, checkLexicon, distance, isIn } from '../src/lexcheck.ts'
import { examplesSize, koreanSize, luyanSize, misheard, samples, slips } from '../src/measure.ts'
import { parse } from '../src/parser.ts'
import { toJSON } from '../src/render.ts'
import { aiReference, examples } from '../src/llms.ts'
import { glyph } from '../src/glyph.ts'
import { outline } from '../src/outline.ts'
import { buildFont } from '../src/font.ts'
import { ALSO, dictionary, introPage } from '../src/page.ts'
import { finder } from '../src/find.ts'
import { DOCS, PICTURES, renderDoc } from '../tools/doc.ts'

const cli = (...args: string[]) => {
  const r = spawnSync(join(ROOT, 'bin', '루얀'), args, { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } })
  return { code: r.status, out: r.stdout }
}
const one = (text: string): any => {
  const p = parse(text)
  assert.deepEqual(p.problems, [], text)
  assert.equal(p.sentences.length, 1, text)
  return toJSON(p.sentences[0])
}
const errors = (text: string) => parse(text).problems.filter((x) => !x.warning)
const FRAMES = new Set(PARTICLES.filter((p) => p.kind === 'frame').map((p) => p.h))
const syl = (w: string) => syllabify(w)![0]

test('sounds: a syllable is a first sound, a vowel and perhaps a final sound', () => {
  assert.equal(allSyllables(false).length, 73)
  assert.equal(allSyllables(true).length, 511)
  for (const w of ['mel', 'sa', 'tang', 'jong', 'wim', 'yom']) assert.equal(syllabify(w)?.length, 1, w)
  for (const w of ['ak', 'yi', 'wuk', 'kta', 'tar', 'fa', 'tas']) assert.equal(syllabify(w), null, w)
})

test('Hangul reading: one standard block per syllable, both ways', () => {
  const all = [...allSyllables(false), ...allSyllables(true)]
  assert.equal(new Set(all.map(toBlock)).size, all.length)
  for (const s of all) assert.equal(roman(fromBlock(toBlock(s))!), roman(s))
  assert.equal(toHangul('sa mel di kit'), '사 멜 디 킷')
  assert.equal(toRoman('사멜디킷'), 'sa mel di kit')
  assert.equal(toRoman(T('sa 이름 나 ta "민수" pa ta 빠른')), `sa ${byGloss('이름')!.w} mel ta "민수" pa ta ${byGloss('빠른')!.w}`, 'two-syllable words stay whole, names as they are')
  assert.equal(toRoman('사 디. 사 멜'), 'sa di. sa mel')
  assert.equal(roman(fromBlock('킫')!), 'kit', 'other spellings of the same sound are read')
  assert.ok(!isStandardBlock('킫') && isStandardBlock('킷'))
  assert.equal(fromBlock('아'), null, 'no syllable without a first sound')
  assert.equal(fromBlock('뜻'), null)
})

test('shapes: grammar words are open; roots are a closed syllable, with a head before it or not', () => {
  const lex = loadLexicon()
  const heads = Object.values(HEADS)
  assert.ok(lex.length >= 400)
  for (const e of lex) {
    assert.ok(!isOpen(e.syls!.at(-1)!), e.h)
    if (e.syls!.length === 2) assert.equal(roman(e.syls![0]), HEADS[e.field], e.h)
    else assert.equal(e.syls!.length, 1, e.h)
  }
  for (const p of PARTICLES) assert.ok(isOpen(p.syl) && !heads.includes(p.w), p.h)
  assert.equal(new Set([...PARTICLES.map((p) => p.w), ...heads]).size, PARTICLES.length + heads.length)
  // the rule of partners: a·e·u take the first consonant, i·o its partner, and heads what is left
  for (const p of PARTICLES) assert.ok(('io'.includes(p.syl.v) ? 'cghdnbw' : 'sktlypwm').includes(p.syl.o), p.h)
  for (const w of heads) assert.ok(isHead(syl(w)), w)
  for (const p of PARTICLES) assert.ok(!isHead(p.syl), p.h)
})

test('a stream of syllables splits into words in only one way', () => {
  assert.deepEqual(syllabify('melteduk')!.map(roman), ['mel', 'te', 'duk'])
  assert.deepEqual(syllabify('tangak')!.map(roman), ['tan', 'gak'])
  assert.deepEqual(syllabify('tanggak')!.map(roman), ['tang', 'gak'])
  const texts = (t: string) => parse(t).toks.map((x) => x.text)
  for (const spaced of [T('sa 나 di 먹다 ya 과일 큰 la 집'), ...samples().filter((s) => s.language === '루얀').map((s) => s.text.replace(/\./g, ''))]) {
    const words = spaced.split(' ')
    assert.deepEqual(texts(spaced), words)
    assert.deepEqual(texts(words.join('')), words)
    assert.deepEqual(texts(toRoman(spaced).replace(/ /g, '')), words)
    assert.deepEqual(parse(words.join('')).sentences.map(toJSON), parse(spaced).sentences.map(toJSON))
  }
})

test('vocabulary: coined, unambiguous, and no word is one easy slip away from another', () => {
  const lex = loadLexicon()
  assert.deepEqual(checkLexicon(lex, loadCompounds()), [])
  const digits = Array.from({ length: 10 }, (_, d) => byGloss(String(d))!)
  for (const a of digits) for (const b of digits) if (a !== b) assert.ok(distance(a.syls!, b.syls!) >= 2, `${a.h} ${b.h}`)
  // the checker really catches what it promises to
  let line = 1
  const fake = (h: string, ko: string, field: string): Entry => ({ h, syls: [...h].map((x) => fromBlock(x)!), w: toRoman(h).replace(/ /g, ''), ko, field, gloss: ko, en: ko, glossEn: ko, line: line++ })
  const kinds = (...es: Entry[]) => checkLexicon(es).map((i) => i.kind)
  assert.deepEqual(kinds(fake('텝', '하나', '사람'), fake('텍', '둘', '물건')), ['혼동'], 'final p and k')
  assert.deepEqual(kinds(fake('텝', '하나', '사람'), fake('멥', '둘', '물건')), [], 't and m are not mixed up…')
  assert.deepEqual(kinds(fake('텝', '하나', '사람'), fake('멥', '둘', '사람')), ['혼동'], '…but words of one field need two sounds')
  assert.deepEqual(kinds(fake('바텝', '하나', '자연'), fake('텝', '둘', '사람')), ['혼동'], 'the rest of a word without its head is a word')
  assert.deepEqual(kinds(fake('바텝', '하나', '몸')), ['표기'], 'the head of another field')
  assert.deepEqual(kinds(fake('문', '하나', '자연'), fake('바윌', '문', '자연')), ['한국어'])
  assert.deepEqual(kinds(fake('사', '하나', '자연')), ['표기'])
  const [pair] = loadCompounds()
  assert.deepEqual(checkLexicon(lex, [pair, { ...pair, ko: '다른 뜻' }]).map((i) => i.kind), ['겹말'], 'one pairing, one meaning')
  assert.deepEqual(checkLexicon(lex, [{ ...pair, ws: [pair.ws[0], 'xxx'] }]).map((i) => i.kind), ['겹말'])
  // and a newly coined word keeps the rules
  const best = candidates('자연', '무지개', lex)[0]
  assert.deepEqual(checkLexicon([...lex, fake(best.h, '무지개', '자연')]), [])
})

test('one similar sound heard wrong never makes another sentence', () => {
  const texts = [...examples().map((e) => e.luyan), ...samples().filter((s) => s.language === '루얀').map((s) => s.text)]
  const s = slips(texts)
  assert.ok(s.similar.heard > 1500)
  assert.equal(s.similar.missed, 0)
  assert.ok(s.noisy.missed / s.noisy.heard < 0.07, `${s.noisy.missed}/${s.noisy.heard} in noise`)
  assert.ok(s.any.missed / s.any.heard < 0.16, `${s.any.missed}/${s.any.heard} for any sound`)
  assert.ok(s.final.missed / s.final.heard < 0.04, `${s.final.missed}/${s.final.heard} final sounds missed`)
  // roots keep the promise in noise too, whatever the sentence
  const known = new Set([...PARTICLES.map((p) => p.w), ...loadLexicon().map((e) => e.w)])
  for (const e of loadLexicon()) {
    e.syls!.forEach((syl, i) => {
      for (const { wrong, slip } of misheard(syl)) if (isIn(NOISY, slip)) assert.ok(!known.has(e.syls!.with(i, wrong).map(roman).join('')), `${e.h}: ${slip}`)
    })
  }
})

test('length is counted the same way on both sides', () => {
  assert.deepEqual(koreanSize('안녕'), { syllables: 2, sounds: 6 })
  assert.deepEqual(koreanSize('200만'), koreanSize('이백만'))
  assert.deepEqual(koreanSize('AI, 3.14'), koreanSize('에이아이 삼점일사'))
  assert.deepEqual(luyanSize(`${T('ho 안녕')} "민수"`), { syllables: 4, sounds: 2 + 3 + 5 }, 'names count')
  assert.ok(examplesSize('하루하루').count >= 10, 'the documents quote this group')
  const list = samples()
  assert.equal(list.filter((s) => s.language === '루얀').length, 2)
  const chinese = list.find((s) => s.language === '중국어')!
  assert.equal(chinese.size.syllables, [...chinese.text.replace(/[，。]/g, '')].length, 'a syllable for every character')
  for (const s of list) if (s.language === '루얀') assert.deepEqual(errors(s.text), [], s.title)
})

test('script: every syllable has its own block, built from the three rules', () => {
  const all = [...allSyllables(false), ...allSyllables(true)]
  assert.equal(new Set(all.map((s) => JSON.stringify(glyph(s)))).size, all.length)
  const letter = (o: string) => glyph({ o, v: '', c: '' })
  assert.equal(letter('b').d, letter('p').d, 'a voiced sound is its partner…')
  assert.deepEqual([letter('b').dots.length, letter('p').dots.length], [1, 0], '…plus a dot')
  assert.equal(letter('m').d, letter('p').d + ' Z', 'a nose sound is its partner closed off')
  assert.ok(glyph(syl('tat')).d.startsWith(glyph(syl('ta')).d), 'the final sound is added below')
  assert.notEqual(glyph(syl('tat')).d, glyph(syl('ta')).d)
})

test('every example sentence parses', () => {
  const list = examples()
  assert.ok(list.length >= 60)
  for (const ex of list) assert.deepEqual(errors(ex.luyan), [], ex.luyan)
})

test('every Luyan sentence quoted in the documentation parses', () => {
  let n = 0
  for (const doc of ['README.md', 'GRAMMAR.md']) {
    const inline = readFileSync(join(ROOT, doc), 'utf8').replace(/```[\s\S]*?```/g, '')
    for (const m of inline.matchAll(/`([^`\n]+)`/g)) {
      const s = m[1]
      const ws = s.split(' ')
      if (!FRAMES.has(ws[0]) || ws.length < 2 || ws.every((w) => FRAMES.has(w)) || /…/.test(s)) continue
      n++
      assert.deepEqual(errors(s), [], `${doc}: ${s}`)
    }
  }
  assert.ok(n >= 30, `checked ${n} quoted sentences`)
  // the guide for AI models composes its sentences in the source
  const guide = [...readFileSync(join(ROOT, 'src', 'llms.ts'), 'utf8').matchAll(/T\('([^']+)'\)/g)].map((m) => T(m[1])).filter((s) => FRAMES.has(s.split(' ')[0]) && s.includes(' '))
  assert.ok(guide.length >= 15, `checked ${guide.length} sentences of the guide`)
  for (const s of guide) assert.deepEqual(errors(s), [], `llms.txt: ${s}`)
})

test('frames carry the speech act and the evidence', () => {
  const ev = ['sa', 'se', 'ci', 'co', 'su'].map((f) => one(T(`${f} 비 tu 오다 la 내일`)).evidence)
  assert.deepEqual(ev, ['직접', '추론', '전언', 'AI·기록', '짐작'])
  assert.equal(one(T('go ta 지우다 ya 종이 이것')).act, '지시')
  assert.equal(one(T('ho 안녕')).np.head.gloss, '안녕')
  assert.equal(parse(T('sa 나 di 오다 ka 너 di 오다')).sentences.length, 2, 'a frame word always starts a new sentence')
})

test('structure: roles, clauses, gaps and embedded utterances are explicit', () => {
  const s = one(T('sa 나 di 먹다 ya 과일 큰 la 집'))
  assert.equal(s.subject.head.gloss, '나')
  assert.equal(s.predicate.tense, '과거')
  assert.deepEqual(s.predicate.complements.map((c: any) => c.role), ['목적어', '~에, ~에서 (장소·때)'])

  assert.equal(one(T('sa 사람 we di 오다 ta 선생님 나')).subject.relative.gap, '주어')
  assert.equal(one(T('sa 책 we 나 di 읽다 ta 큰 뜻')).subject.relative.gap, '목적어')
  assert.equal(one(T('sa 사람 we 나 di 주다 ya 책 le 그이 ta 친구 나')).subject.relative.gap, '대명사')

  const nested = one(T('ci 그이 di 말하다 wa co 화면 ta 부수다'))
  assert.equal(nested.evidence, '전언')
  assert.equal(nested.predicate.complements[0].body.evidence, 'AI·기록', 'the chain of sources is kept')

  const fronted = one(T('sa bo 너 ta 오다 mu 나 tu 기쁜'))
  assert.equal(fronted.fronted[0].clause, '조건')
  assert.equal(fronted.subject.head.gloss, '나')

  // clauses reach as far as they can; the closing word ends them early
  assert.equal(one(T('sa 나 di 보다 ya 사람 we di 오다 la 집')).predicate.complements.length, 1)
  assert.equal(one(T('sa 나 di 보다 ya 사람 we di 오다 mu la 집')).predicate.complements.length, 2)

  assert.equal(one(T('go ta 확인하다 ya 코드 pa ta 보여_주다 ya 틀림 모든')).predicate.and.verb[0].gloss, '보여 주다')
  assert.equal(one(T('ka 너 ta 좋아하다 ya 커피 bi 물')).predicate.complements[0].np.or.head.gloss, '물')
})

test('answers echo the tense word', () => {
  assert.deepEqual(one(T('sa di')).predicate, { tense: '과거', verb: null })
  assert.deepEqual(one(T('sa di ma')).predicate, { tense: '과거', negated: true, verb: null })
})

test('names and foreign words go in quotes', () => {
  assert.deepEqual(one(T('co 수 "파이" ta 3 소수점 1 4')).subject.modifiers, [{ word: '"파이"', gloss: '"파이"', kind: '이름' }])
})

test('mistakes get a reason and a fix, in Korean', () => {
  const eat = byGloss('먹다')!.h
  const five = byGloss('5')!.h
  assert.match(errors(T('sa 나 먹다 ya 과일'))[0].fix!, /때말이 꼭 와야/)
  assert.match(errors(`${T('sa 나 di')} 먹다 ${T('ya 과일')}`)[0].fix!, new RegExp(`"먹다"는 루얀으로 "${eat}"`))
  assert.match(errors(`${T('sa 나 di 가다 le')} 식당`)[0].fix!, new RegExp(`"식당"은 루얀으로 "${T('집 먹다')}"`), 'compounds too')
  assert.match(errors(`${T('sa 나 ta 큰')} 5`)[0].fix!, new RegExp(`${five}\\(으\\)로 쓰세요`))
  assert.match(errors(T('나 ta 기쁜'))[0].message, /틀말로 시작해야/)
  assert.match(errors(T('sa 나 di 오다 pe 그이 di 오다'))[0].fix!, /다음 틀말 바로 뒤에/)
  assert.match(errors(T('sa bo 너 ta 오다 나 tu 기쁜'))[0].message, /로 닫아야/)
  assert.throws(() => T('sa 없는말'))
  // a word heard wrong: what it may have been
  const fruit = byGloss('과일')!
  const slip = misheard(fruit.syls![1]).find((x) => isIn(SIMILAR, x.slip))!
  const heard = [fruit.syls![0], slip.wrong].map(toBlock).join('')
  assert.match(errors(`${T('sa 나 di 먹다 ya')} ${heard}`)[0].fix!, new RegExp(`혹시.*"${fruit.h}"\\(과일\\)`))
  assert.match(errors(`${T('sa 나')} 티 ${eat}`)[0].fix!, new RegExp(`혹시.*"${T('di')}"\\(과거\\)`))
  assert.match(errors(`${T('sa 나 di 보다 ya')} ${toBlock(byGloss('엄마')!.syls![0])}`)[0].message, /갈래 머리\(사람\)/, 'a head without its word')
})

test('cli: analysis, dictionary, conversion, script, checks', () => {
  const s = T('sa 나 di 먹다 ya 과일')
  const g = cli(s)
  assert.equal(g.code, 0)
  assert.match(g.out, /\[직접\]/)
  assert.match(g.out, /진술 · 직접 앎/)
  assert.equal(cli('로마자', T('ho 안녕')).out, toRoman(T('ho 안녕')) + '\n')
  assert.equal(cli('한글', 'sa mel').out, '사 멜\n')
  assert.match(cli('사전', '물').out, new RegExp('^' + byGloss('물')!.h))
  assert.match(cli('사전', '식당').out, /겹말/)
  assert.match(cli('사전', toHangul(HEADS.자연)).out, /갈래 머리\] 자연/)
  assert.match(cli('통계').out, /비슷한 소리 .* 0\.0%/)
  assert.match(cli('글자', s).out, /^<svg [^>]*viewBox/)
  assert.match(cli('새말', '자연', '무지개').out, /같은 분야와의 거리/)
  assert.equal(cli('검사').code, 0)
  assert.equal(cli(T('sa 나 먹다')).code, 0, 'a bare noun phrase is a sentence')
  assert.equal(cli(T('sa 나 먹다 ya 과일')).code, 1)
})

// The few parts of a font file the tests look at: which glyph a typed character shows (cmap), what
// a block is composed of (glyf), and how typed letters join (the ligature lookups of GSUB).
function readFont(bytes: Uint8Array) {
  const f = Buffer.from(bytes)
  const table = (name: string) => {
    for (let at = 12; at < 12 + f.readUInt16BE(4) * 16; at += 16) {
      if (f.toString('latin1', at, at + 4) === name) return f.subarray(f.readUInt32BE(at + 8), f.readUInt32BE(at + 8) + f.readUInt32BE(at + 12))
    }
    throw new Error(`no ${name} table`)
  }
  const cmap = table('cmap').subarray(20)
  const n = cmap.readUInt16BE(6) / 2
  const glyphOf = (ch: string) => {
    const code = ch.charCodeAt(0)
    for (let i = 0; i < n; i++) {
      if (code <= cmap.readUInt16BE(14 + i * 2)) return code >= cmap.readUInt16BE(16 + n * 2 + i * 2) ? (code + cmap.readUInt16BE(16 + n * 4 + i * 2)) & 0xffff : 0
    }
    return 0
  }
  const [loca, glyf] = [table('loca'), table('glyf')]
  const partsOf = (id: number) => {
    const at = loca.readUInt16BE(id * 2) * 2
    const ids: number[] = []
    for (let p = at + 10, more = glyf.readInt16BE(at) === -1; more; p += 6) {
      ids.push(glyf.readUInt16BE(p + 2))
      more = (glyf.readUInt16BE(p) & 0x20) !== 0
    }
    return ids
  }
  const lookups = table('GSUB').subarray(table('GSUB').readUInt16BE(8))
  const shape = (text: string) => {
    let run = [...text].map(glyphOf)
    for (let l = 0; l < lookups.readUInt16BE(0); l++) {
      const lookup = lookups.subarray(lookups.readUInt16BE(2 + l * 2))
      const sub = lookup.subarray(lookup.readUInt16BE(6))
      const cover = sub.subarray(sub.readUInt16BE(2))
      const firsts = Array.from({ length: cover.readUInt16BE(2) }, (_, i) => cover.readUInt16BE(4 + i * 2))
      const out: number[] = []
      for (let i = 0; i < run.length; ) {
        const k = firsts.indexOf(run[i])
        const set = k < 0 ? null : sub.subarray(sub.readUInt16BE(6 + k * 2))
        let [used, to] = [1, run[i]]
        for (let j = 0; set && j < set.readUInt16BE(0) && used === 1; j++) {
          const lig = set.subarray(set.readUInt16BE(2 + j * 2))
          const rest = Array.from({ length: lig.readUInt16BE(2) - 1 }, (_, m) => lig.readUInt16BE(4 + m * 2))
          if (rest.every((g, m) => run[i + 1 + m] === g)) [used, to] = [rest.length + 1, lig.readUInt16BE(0)]
        }
        out.push(to)
        i += used
      }
      run = out
    }
    return run
  }
  return { f, glyphOf, partsOf, shape }
}

test('outlines: a pen stroke becomes the edge of its ink, clockwise, with holes the other way', () => {
  const same = (p: [number, number]) => p
  const area = (c: { x: number; y: number; on: boolean }[]) => {
    const q = c.filter((p) => p.on)
    return q.reduce((a, p, i) => a + (p.x * q[(i + 1) % q.length].y - q[(i + 1) % q.length].x * p.y) / 2, 0)
  }
  const span = (cs: { x: number; y: number }[][]) => [Math.min, Math.max].flatMap((f) => [f(...cs.flat().map((p) => p.x)), f(...cs.flat().map((p) => p.y))]).map(Math.round)
  const bar = outline('M0,0 L100,0', [], 10, same)
  assert.equal(bar.length, 1)
  assert.deepEqual(span(bar), [-10, -10, 110, 10], 'the line, grown by the pen on every side, with round ends')
  assert.ok(area(bar[0]) < -2000 && area(bar[0]) > -(100 * 20 + Math.PI * 100), 'clockwise, and about as large as the ink')
  const bend = outline('M0,0 L100,0 L100,100', [], 10, same)
  assert.equal(bend.length, 1, 'a corner is part of the same stroke')
  assert.deepEqual(span(bend), [-10, -10, 110, 110])
  const [edgeA, edgeB] = outline('M0,0 L100,0 L50,80 Z', [], 5, same).map(area)
  assert.ok(edgeA * edgeB < 0 && Math.abs(edgeA + edgeB) > 1000, 'a closed stroke: an outer edge and a hole')
  const [dot] = outline('', [[50, 50, 20]], 5, same)
  assert.deepEqual(span([dot]), [30, 30, 70, 70])
  assert.ok(area(dot) < 0)
})

test('font: the reading — typed in Hangul or in letters — comes out as the same blocks', () => {
  const font = readFont(buildFont())
  let sum = 0
  for (let i = 0; i < font.f.length; i += 4) sum = (sum + font.f.readUInt32BE(i)) >>> 0
  assert.equal(sum, 0xb1b0afba, 'the sum the file format asks for')

  const all = [...allSyllables(false), ...allSyllables(true)]
  const ids = all.map((s) => font.glyphOf(toBlock(s)))
  assert.ok(!ids.includes(0) && new Set(ids).size === all.length, 'every syllable has a block of its own')
  all.forEach((s, i) => {
    // a block is composed of its letters: the first sound, the vowel mark, and a final sound if there is one
    assert.deepEqual(font.partsOf(ids[i]).slice(0, 2), [font.glyphOf(s.o), font.glyphOf(s.v)], roman(s))
    assert.equal(font.partsOf(ids[i]).length, s.c ? 3 : 2, roman(s))
    assert.deepEqual(font.shape(roman(s)), [ids[i]], `${roman(s)} typed in letters`)
  })
  const turned = (h: string) => font.partsOf(font.glyphOf(h))[2]
  assert.equal(turned('멜'), turned('홀'), 'the same final letter…')
  assert.notEqual(turned('멜'), font.glyphOf('l'), '…which is the first-sound letter turned upside down')

  const typed = (text: string) => [...text].map(font.glyphOf)
  const sentence = T('sa 나 di 먹다 ya 과일')
  assert.deepEqual(font.shape(toRoman(sentence)), typed(sentence))
  assert.deepEqual(font.shape(toRoman(sentence).replace(/ /g, '')), typed(sentence.replace(/ /g, '')), 'without spaces too')
  assert.deepEqual(font.shape('tangak'), typed('탄각'), 'a consonant before a vowel starts the next syllable')
  assert.deepEqual(font.shape('tanggak'), typed('탕각'))
  assert.equal(font.glyphOf('킫'), font.glyphOf('킷'), 'other Hangul spellings of the same sound are read')
  assert.equal(font.glyphOf('ㅁ'), font.glyphOf('m'), 'a letter on its own, as when a block is half typed')
  assert.deepEqual(typed('안x5'), [0, 0, 0], 'what is not Luyan is left to other fonts')

  assert.ok(spawnSync(join(ROOT, 'bin', '루얀'), ['글꼴']).stdout.equals(font.f), 'the 글꼴 command writes the font')
})

test('everything has an English meaning, and the English page is in English', () => {
  const lex = loadLexicon()
  for (const e of lex) assert.ok(/^[\x20-\x7e×]+$/.test(e.en) && e.glossEn, `${e.h} ${e.gloss}: ${e.en}`)
  assert.equal(new Set(lex.map((e) => e.glossEn)).size, lex.length, 'no two words with the same first meaning')
  for (const p of PARTICLES) assert.ok(p.en, p.h)
  for (const c of loadCompounds()) assert.ok(/^[\x20-\x7e]+$/.test(c.en) && c.glossEn && c.gloss, `${c.h} ${c.gloss}: ${c.en}`)
  for (const e of examples()) assert.ok(e.en && !/[가-힣]/.test(e.en), e.luyan)
  const text = introPage('en').replace(/<style>[^]*?<\/style>|<[^>]+>/g, ' ')
  assert.deepEqual([...new Set(text.match(/[ㄱ-ㅎㅏ-ㅣ가-힣]+/g))].sort(), ['민수', '파이', '한국', '한국어'], 'only names in their own letters, and the link to the Korean page')
})

test('the dictionary on the page finds a word by its meanings, its reading and its forms', () => {
  for (const lang of ['ko', 'en'] as const) {
    const { words, groups, after } = dictionary(lang)
    const find = finder(words, after)
    assert.equal(words.length, loadLexicon().length + loadCompounds().length + PARTICLES.length)
    for (const w of words) {
      const [reading, means, group, , spelled = reading] = w
      assert.ok(groups[group] && !/[<>&]/.test(means), reading)
      const meanings = means.replace(/\(.*?\)/g, '').split(/[;,]/).filter((x) => /^[\s가-힣a-z]+$/i.test(x))
      for (const q of [reading, spelled, ...meanings]) assert.ok(find(q)!.exact && find(q)!.words.includes(w), `${reading}: ${q}`)
    }
    const script = introPage(lang).match(/<script>([^]+)<\/script>/)![1]
    assert.doesNotThrow(() => new Function(script), lang)
  }
  for (const h of ALSO.keys()) assert.ok(dictionary('ko').words.some((w) => w[0] === h), `${h} in ALSO is no word`)

  const search = (lang: 'ko' | 'en') => {
    const { words, after } = dictionary(lang)
    const find = finder(words, after)
    return (q: string) => find(q)!.words.map((w) => w[0])
  }
  const [ko, en] = [search('ko'), search('en')]
  const first = { 사랑해: '사랑하다', 먹었어요: '먹다', 갔어: '가다', 와요: '오다', 들어: '듣다', 추워요: '차가운', 예뻐: '아름다운', 빨라: '빠른', 도와주세요: '돕다', 크다: '큰', 쉽다: '쉬운', 길다: '긴', 하얗다: '하얀', 고양이가: '고양이', 물을: '물', 집에서: '집', 안녕하세요: '안녕', 언니: '형제 여자', 사과를: '과일 빨간', 배불러: '가득한 배', 식ㄷ: '집 먹다', 네: 'sa ta', 왜: 'wo 무엇', running: '달리다', went: '가다' }
  for (const [q, spec] of Object.entries(first)) assert.equal(ko(q)[0], T(spec), q)
  assert.deepEqual(ko('달걀'), [T('달걀'), T('달걀 풀')], 'a word, and the pairings it is in')
  assert.deepEqual(ko('나는 너를 사랑해'), T('나 너 사랑하다').split(' '), 'every word of a Korean sentence')
  assert.deepEqual(ko(T('sa 나 di 먹다 ya 과일')), T('sa 나 di 먹다 ya 과일').split(' '), 'and of a Luyan one')
  assert.deepEqual(ko('12'), T('1 2').split(' '))
  for (const [q, spec] of Object.entries({ books: '책', making: '하다', studies: '배우다', happiness: '기쁜', yes: 'sa ta', how: 'lu 무엇' })) assert.equal(en(q)[0], toRoman(T(spec)), q)
  assert.deepEqual(en('I love you'), toRoman(T('나 사랑하다 너')).split(' '))
  // the same letters, but not the same word
  for (const q of ['구도', '육로', '바자', '도자기', '하나님']) assert.deepEqual(ko(q), [], q)
  for (const q of ['pineapple', 'golf', '?', '']) assert.ok(!finder(dictionary('en').words, ['', ''])(q)?.words.length, q)
})

test('the documentation shows what the program really does', () => {
  // every `$ bin/루얀 "…"` in the README, with the output printed under it
  let shown = 0
  for (const [, args, out] of readFileSync(join(ROOT, 'README.md'), 'utf8').matchAll(/^\$ bin\/루얀 "(.+)"\n((?:(?!```).+\n)+)/gm)) {
    shown++
    assert.equal(cli(args).out.trim(), out.trim(), args)
  }
  assert.equal(shown, 2)
  // the table of similar sounds in the grammar is the one the checker uses
  const rows = [...readFileSync(join(ROOT, 'GRAMMAR.md'), 'utf8').matchAll(/^ {3}\| (첫소리|모음|받침) \| (.+) \| (.+) \|$/gm)]
  assert.equal(rows.length, 3)
  for (const [, part, similar, noisy] of rows) {
    const p = ({ 첫소리: 'o', 모음: 'v', 받침: 'c' } as const)[part]!
    const pairs = (cell: string) => cell.split(' · ').flatMap((g) => g.split('/').flatMap((a, _, all) => all.filter((b) => b !== a).map((b) => `${a}|${b}`)))
    assert.deepEqual(new Set(pairs(similar)), SIMILAR[p], part)
    assert.deepEqual(new Set([...pairs(similar), ...pairs(noisy)]), NOISY[p], part)
  }
})

test('generated files are in step with the tables', () => {
  assert.ok(readFileSync(join(ROOT, '루얀.ttf')).equals(Buffer.from(buildFont())), 'run: bin/루얀 글꼴 > 루얀.ttf')
  assert.equal(readFileSync(join(ROOT, 'llms.txt'), 'utf8'), aiReference(), 'run: bin/루얀 설명서 > llms.txt')
  assert.equal(readFileSync(join(ROOT, 'index.html'), 'utf8'), introPage(), 'run: bin/루얀 소개 > index.html')
  assert.equal(readFileSync(join(ROOT, 'en', 'index.html'), 'utf8'), introPage('en'), 'run: bin/루얀 소개 영어 > en/index.html')
  for (const doc of DOCS) assert.equal(readFileSync(join(ROOT, doc), 'utf8'), renderDoc(doc), 'run: node tools/doc.ts')
  for (const [name, make] of Object.entries(PICTURES)) assert.equal(readFileSync(join(ROOT, name), 'utf8'), make(), 'run: node tools/doc.ts')
})
