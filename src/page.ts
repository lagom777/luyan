// The introduction page: a box to type in with the font, the script chart, the tables of grammar
// words and class heads, the measurements and the examples, all drawn in the Luyan script. Built
// from the same tables as everything else, so it cannot drift.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Syl, CODAS, VOWELS, roman, syllabify, toBlock, toRoman } from './phonology.ts'
import { BAND, CELL, STROKE, blockBody, blockId } from './glyph.ts'
import { buildFont } from './font.ts'
import { HEAD_FIELD, PARTICLE, ROOT, byGloss, compose as T, loadLexicon } from './words.ts'
import { NOISY, isIn } from './lexcheck.ts'
import { misheard, numbers, samples } from './measure.ts'
import { tokenize } from './parser.ts'
import { gloss } from './render.ts'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const SOUND: Record<string, string> = { p: 'ㅍ', b: 'ㅂ', m: 'ㅁ', t: 'ㅌ', d: 'ㄷ', n: 'ㄴ', k: 'ㅋ', g: 'ㄱ', ng: 'ㅇ받침', c: 'ㅊ', j: 'ㅈ', s: 'ㅅ', h: 'ㅎ', l: 'ㄹ', w: 'w (와·위)', y: 'y (야·유)', a: 'ㅏ', e: 'ㅔ', i: 'ㅣ', o: 'ㅗ', u: 'ㅜ' }
// Rows of the grammar table: the consonant before a·e·u, its partner before i·o, what they do.
const FAMILY: [string, string, string][] = [['s', 'c', '진술 — 어떻게 아는가'], ['k', 'g', '답이나 행동을 구함'], ['', 'h', '내 약속과 마음'], ['t', 'd', '때 (술어를 연다)'], ['l', 'n', '자리와 관계'], ['y', 'w', '대상과 관계'], ['p', 'b', '잇기'], ['w', '', '절'], ['m', '', '부정, 절 닫기']]
const HEAD_ROWS: [string, string][] = [['b', '세상에 있는 것'], ['g', '하는 일과 쓰는 것'], ['j', '머릿속'], ['n', '어떠한가, 얼마인가'], ['d', '어디, 언제']]
const name = (sound: string) => SOUND[sound].split(' ')[0]
const REPO = 'https://github.com/lagom777/luyan'
const ABOUT = 'AI 시대에 사람끼리, 사람과 AI가 오해 없이 통하도록 새로 지은 언어. 고유 글자, 문법, 예문을 보고 직접 써 볼 수 있다.'

export function introPage(): string {
  const used = new Map<string, Syl>()
  const block = (s: Syl, cls = '') => {
    used.set(blockId(s), s)
    return `<svg class="b ${cls}" viewBox="0 0 ${CELL.w} ${CELL.h}"><use href="#${blockId(s)}" width="${CELL.w}" height="${CELL.h}"/></svg>`
  }
  const blocks = (syls: Syl[], cls = '') => `<span class="bs">${syls.map((s) => block(s, cls)).join('')}</span>`
  // One letter or vowel mark on its own, cropped to its band of the block.
  const part = (o: string, v: string, c: string) => {
    const s = { o, v, c }
    used.set(blockId(s), s)
    const [y, h] = BAND[o ? 'o' : v ? 'v' : 'c']
    return `<svg class="b" viewBox="0 ${y} ${CELL.w} ${h}" style="height:${((2.5 * h) / CELL.h).toFixed(2)}em"><use href="#${blockId(s)}" width="${CELL.w}" height="${CELL.h}"/></svg>`
  }
  // A sentence as columns: blocks, reading, meaning.
  const line = (text: string) => tokenize(text).toks.map((t) => {
    const top = t.syls ? blocks(t.syls, t.particle ? 'g' : '') : `<span class="name">${esc(t.text.slice(1, -1))}</span>`
    return `${t.kind === 'frame' ? '<i class="brk"></i>' : ''}<span class="w${t.particle ? ' g' : ''}">${top}<b>${t.syls ? t.text : ''}</b><small>${esc(gloss(t).replace(/[[\]"]/g, ''))}</small></span>`
  }).join('')
  const card = (glyph: string, a: string, b: string) => `<span class="card">${glyph}<b>${a}</b><small>${b}</small></span>`
  const letters = (names: string[]) => names.map((n) => card(n === 'ng' ? part('', '', 'ng') : part(n, '', ''), n, SOUND[n])).join('')
  const word = (g: string) => byGloss(g)!
  const syl = (w: string) => syllabify(w)![0]

  const grid = FAMILY.map(([first, second, title]) => `<tr><th><span class="bs">${[first, second].filter(Boolean).map((o) => part(o, '', '')).join('')}</span><small>${[first, second].filter(Boolean).map(name).join(' · ')}<br>${title}</small></th>${VOWELS.map((v) => {
    const p = PARTICLE.get(('io'.includes(v) ? second : first) + v)
    const here = p && !(first === 'w' && v === 'o')
    return `<td>${here ? `${block(p.syl, 'g')}<b>${p.h}</b><small>${esc(p.evidence ?? p.ko.split(/ — | \(/)[0])}</small>` : ''}</td>`
  }).join('')}</tr>`).join('')
  const lex = loadLexicon()
  const heads = HEAD_ROWS.map(([o, title]) => `<tr><th>${part(o, '', '')}<small>${name(o)}<br>${title}</small></th>${['a', 'e', 'u'].map((v) => {
    const field = HEAD_FIELD.get(o + v)
    const mine = lex.filter((e) => e.field === field && e.syls!.length === 2)
    return `<td>${field ? `${block(syl(o + v), 'h')}<b>${toBlock(syl(o + v))} · ${field}</b><small>${mine.slice(0, 3).map((e) => `${e.h} ${e.gloss}`).join('<br>')}</small>` : '<small>빈자리</small>'}</td>`
  }).join('')}</tr>`).join('')
  const digits = Array.from({ length: 10 }, (_, d) => word(String(d))).map((e) => card(blocks(e.syls!), e.gloss, e.h)).join('')
  const eat = word('먹다')
  const wrong = misheard(eat.syls![0]).filter((x) => isIn(NOISY, x.slip)).map(({ wrong: s, slip: [, a, b] }) => `<span class="card${lex.some((e) => e.w === roman(s)) ? '' : ' no'}">${block(s)}<b>${toBlock(s)}</b><small>${a} → ${b}</small></span>`).join('')

  const n = numbers()
  const row = (cells: (string | number)[], cls = '') => `<tr class="${cls}">${cells.map((c, i) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`
  const rights = samples().filter((s) => s.title === '인권선언 1조').sort((a, b) => a.size.sounds - b.size.sounds)
  const fable = samples().filter((s) => s.title === '북풍과 해')
  const of = (language: string) => fable.find((s) => s.language === language)!.size

  const sections: string[] = []
  let open = false
  for (const raw of readFileSync(join(ROOT, 'examples.tsv'), 'utf8').split('\n')) {
    const head = raw.match(/^# ── (.+)$/)
    if (head) sections.push(`${open ? '</div>' : ''}<h3>${esc(head[1])}</h3><div class="ex">`), (open = true)
    if (!raw || raw.startsWith('#') || raw.startsWith('루얀\t')) continue
    const [a, ko = ''] = raw.split('\t')
    sections.push(`<div class="s"><div class="l">${line(a)}</div><p>${esc(ko)}</p></div>`)
  }
  sections.push(`</div><h3>견주어 본 글</h3><div class="ex hero">${samples().filter((s) => s.language === '루얀').map((s) => `<div class="s"><div class="l">${line(s.text)}</div><p>${esc(samples().find((k) => k.title === s.title && k.language === '한국어')!.text)}</p></div>`).join('')}</div>`)

  const sample = (spec: string, ko: string) => `<div class="s"><div class="l">${line(T(spec))}</div><p>${ko}</p></div>`
  const mel = word('나').syls![0]
  const typed = T('sa 나 di 먹다 ya 과일 큰')
  const fruit = word('과일')
  const body = `
<header><div class="logo">${block(syl('lu'), 'g')}${block(word('무엇').syls![0])}</div>
<h1>루얀 <span>어떻게 아는지부터 말하는 언어</span></h1>
<p class="lead">AI 시대에 사람끼리, 사람과 AI가 <b>오해 없이</b> 통하도록 새로 지은 언어. 이름 <b>${T('lu 무엇')}</b>은 이 말로 “어떻게?”라는 뜻이다. 글자도 낱말도 어느 나라 말에서 빌리지 않았다.</p></header>
<div class="ex hero">${sample('ka 너 ta 믿다 ya 정보 we 그AI di 보여_주다', 'AI가 보여 준 정보를 믿어?')}${sample('sa 나 ta 믿다 pu 나 di 확인하다 ya 이것', '(직접 앎) 내가 확인했으니까 믿어.')}</div>
<ul class="why">
<li><b>첫 음절이 말의 종류와 출처를 밝힌다.</b> 직접 본 것인지, 추론인지, 사람에게 들었는지, <em>AI·기록이 그렇다고 한 것인지</em>, 짐작인지 — 밝히지 않고는 진술할 수 없다.</li>
<li><b>해석이 언제나 하나다.</b> 술어는 때말이 열고 역할은 모두 표시되어, 사람이 읽어도 기계가 읽어도 같은 구조가 나온다.</li>
<li><b>잘못 들어도 다른 말이 되지 않는다.</b> 비슷한 소리 하나만 다른 두 낱말이 없다. 잘못 들으면 없는 말이 되니 바로 되물을 수 있다.</li>
<li><b>자주 쓰는 말은 한 음절이다.</b> 뜻말 ${n.뜻말}개 가운데 자주 쓰는 ${n.짧은말}개는 한 음절, 나머지는 분야를 알리는 머리를 붙인 두 음절이다. 붙여 말해도 낱말이 한 가지로만 갈린다.</li>
<li><b>외울 문법이 표 하나다.</b> 문법말은 ${n.문법말}개뿐이고 활용·복수·성별·높임말이 없다.</li>
</ul>

<h2>써 보기</h2>
<p>아래 칸에 <b>한글 자판으로 읽는 법을 치면</b> 루얀 글자로 보인다. 로마자(<code>${toRoman(typed)}</code>)로 쳐도 같은 글자가 된다.
글꼴 <a href="${REPO}/raw/main/${encodeURI('루얀.ttf')}"><code>루얀.ttf</code></a>가 하는 일이 이것이고, 글꼴을 깔면 다른 프로그램에서도 이렇게 쓴다.</p>
<textarea class="try" rows="2" spellcheck="false" autocomplete="off" aria-label="루얀 써 보기" oninput="this.nextElementSibling.lastChild.textContent=this.value">${typed}</textarea>
<p class="note">친 글(읽는 법): <span>${typed}</span></p>

<h2>잘못 들으면</h2>
<p><b>${eat.h}</b>(${eat.gloss})의 소리 하나를 비슷한 소리로 잘못 들은 경우 전부다. 어느 것도 루얀 낱말이 아니어서, 듣는 사람도 AI도 잘못 들었다는 것을 안다. 다른 뜻말도 모두 이렇다.</p>
<div class="rule"><div>${card(blocks(eat.syls!), eat.h, eat.gloss)}</div><div>${wrong}</div></div>

<h2>글자</h2>
<p>한 블록이 한 음절이다. 위에서 아래로 <b>첫소리 · 모음 · 받침</b>을 쌓는다. 받침은 같은 글자를 <b>뒤집어서</b> 아래에 받친다.</p>
<div class="build">${card(part(mel.o, '', ''), mel.o, '첫소리')}<i>+</i>${card(part('', mel.v, ''), mel.v, '모음')}<i>+</i>${card(part('', '', mel.c), mel.c, '받침 (뒤집힘)')}<i>=</i>${card(block(mel), toBlock(mel), '나')}
<span class="gap"></span>${card(part('s', '', ''), 's', '첫소리')}<i>+</i>${card(part('', 'a', ''), 'a', '모음')}<i>=</i>${card(block({ o: 's', v: 'a', c: '' }, 'g'), '사', '문법말: 직접 아는 진술')}</div>
<h3>첫소리 글자 열여섯</h3>
<div class="rule"><div>${letters(['p', 'b', 'm'])}</div><div>${letters(['t', 'd', 'n'])}</div><div>${letters(['k', 'g', 'ng'])}</div><div>${letters(['c', 'j'])}</div></div>
<p class="note">같은 자리의 소리는 같은 모양이다. <b>점 하나를 찍으면 울림소리</b>(p→b, t→d, k→g, c→j), <b>열린 쪽을 막으면 콧소리</b>(p→m, t→n, k→ng). ng는 받침으로만 쓴다.</p>
<div class="rule"><div>${letters(['s', 'h', 'l'])}</div><div>${letters(['y', 'w'])}</div></div>
<p class="note">y와 w는 모음 i·u 표시를 크게 키운 것이다(세로획, 동그라미).</p>
<h3>모음 표시 다섯</h3>
<div class="rule"><div>${VOWELS.map((v) => card(part('', v, ''), v, SOUND[v])).join('')}</div></div>
<p class="note">a는 가로획. 앞모음은 세로획(i 하나, e 둘), 뒷모음은 점(u 하나, o 둘).</p>
<h3>받침 일곱</h3>
<div class="rule"><div>${CODAS.map((c) => card(part('', '', c), c, '')).join('')}</div></div>

<h2>문법말 — 이 표가 전부다</h2>
<p><b>자음이 갈래</b>를, <b>모음이 그 안의 하나</b>를 고른다. 자음은 둘씩 짝이어서 ㅏ·ㅔ·ㅜ 앞에는 첫째가, ㅣ·ㅗ 앞에는 짝이 온다. 그래서 과거 <b>디</b>를 <b>티</b>나 <b>데</b>로 잘못 들어도 다른 문법말이 되지 않는다.</p>
<div class="scroll"><table class="big"><tr><th></th>${VOWELS.map((v) => `<th>${v} · ${SOUND[v]}</th>`).join('')}</tr>${grid}</table></div>

<h2>뜻말과 갈래 머리</h2>
<p>자주 쓰는 뜻말은 받침 있는 한 음절이다(<b>${T('사람')}</b> 사람, <b>${T('물')}</b> 물). 나머지는 앞에 <b>갈래 머리</b>가 붙는다. 머리만 들어도 무엇에 관한 말인지 알고, 머리를 놓치면 남은 음절은 낱말이 아니다.</p>
<div class="build">${card(block(fruit.syls![0], 'h'), toBlock(fruit.syls![0]), '머리: 물건')}<i>+</i>${card(block(fruit.syls![1]), toBlock(fruit.syls![1]), '혼자서는 없는 말')}<i>=</i>${card(blocks(fruit.syls!), fruit.h, fruit.gloss)}</div>
<div class="scroll"><table class="big heads"><tr><th></th><th>a · ㅏ</th><th>e · ㅔ</th><th>u · ㅜ</th></tr>${heads}</table></div>

<h2>수</h2>
<p>한 자리에 한 음절, 앞에서부터 읽는다. 열 개가 서로 뚜렷하게 두 소리 이상 다르다.</p>
<div class="rule"><div>${digits}</div></div>

<h2>가장 효율적인 언어인가?</h2>
<p>그렇게 말할 수는 없다. 잰 것은 이만큼이다. <b>소리 수</b>(자음·모음 하나씩)가 음절 수보다 말하는 시간에 가깝다.</p>
<div class="two"><div><h3>인권선언 1조</h3><table class="num">${row(['언어', '음절', '소리'], 'top')}${rights.map((s) => row([s.language, s.size.syllables, s.size.sounds], s.language === '루얀' ? 'me' : '')).join('')}</table></div>
<div><h3>한국어와</h3><table class="num">${row(['글', '루얀 소리', '한국어 소리'], 'top')}${row([`예문 ${n.예문}개`, n.루얀소리, n.한국어소리])}${row(['북풍과 해', of('루얀').sounds, of('한국어').sounds])}${row(['인권선언 1조', ...rights.filter((s) => s.language === '루얀' || s.language === '한국어').map((s) => s.size.sounds)])}</table>
<h3>한 군데를 잘못 듣고도 모르는 비율</h3><table class="num">${row(['비슷한 소리 (ㅍ/ㅂ, ㅔ/ㅣ, 받침 ㄴ/ㅁ …)', n.비슷한소리])}${row(['시끄러우면 헷갈리는 소리까지 (ㅍ/ㅌ/ㅋ …)', n.시끄러운소리])}${row(['아무 소리나', n.아무소리])}${row(['받침 하나를 놓침', n.받침놓침])}${row(['음절 하나를 통째로 놓침', n.음절놓침])}</table></div></div>
<p class="note">일상 문장은 한국어와 길이가 비슷하고, 글말은 짧다. 루얀 번역은 루얀을 지은 쪽이 했으니 유리하게 나왔을 수 있고, 사람이 실제로 말하고 들어 본 적은 없다.
언어마다 음절에 담는 정보와 말하는 빠르기가 맞바꿈이 되어 1초에 주고받는 정보는 39비트쯤으로 비슷하다는 연구도 있다(<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6984970">Coupé 외, 2019</a>). 루얀이 노리는 것은 더 빠른 말이 아니라 <b>되묻지 않아도 되는 말</b>이다.</p>

<h2>문장</h2>
<p>블록 아래 첫 줄은 한글로 적은 읽는 법, 둘째 줄은 뜻이다. 색이 다른 낮은 블록이 문법말이다.</p>
${sections.join('\n')}
<footer>문법 전체, 사전, 글꼴, 문장 분석기는 <a href="${REPO}">github.com/lagom777/luyan</a>에 있다. 누구나 자유롭게 쓸 수 있다(MIT).</footer>
`
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-34 -8 ${CELL.h + 16} ${CELL.h + 16}" fill="none" stroke="#b23a1e" color="#b23a1e" stroke-width="${STROKE + 4}" stroke-linecap="round" stroke-linejoin="round">${blockBody(word('무엇').syls![0])}</svg>`
  const symbols = [...used].map(([id, s]) => `<symbol id="${id}" viewBox="0 0 ${CELL.w} ${CELL.h}">${blockBody(s)}</symbol>`).join('')
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>루얀 — 어떻게 아는지부터 말하는 언어</title>
<meta name="description" content="${ABOUT}"><meta property="og:type" content="website"><meta property="og:title" content="루얀 — 어떻게 아는지부터 말하는 언어"><meta property="og:description" content="${ABOUT}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<style>@font-face{font-family:Luyan;src:url(data:font/ttf;base64,${Buffer.from(buildFont()).toString('base64')}) format("truetype")}${CSS}</style></head><body><svg width="0" height="0" style="position:absolute"><defs>${symbols}</defs></svg><main>${body}</main></body></html>
`
}

const CSS = `
:root{color-scheme:light dark;--fg:#1c1b22;--bg:#faf8f3;--mut:#6f6d78;--line:#e3dfd4;--acc:#b23a1e;--head:#1f6a8c;--card:#fff}
@media (prefers-color-scheme:dark){:root{--fg:#edebe4;--bg:#15151a;--mut:#9c9aa6;--line:#2d2c35;--acc:#ff9a6b;--head:#7cc4e4;--card:#1e1d25}}
*{box-sizing:border-box}body{margin:0;font:16px/1.65 system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:var(--fg);background:var(--bg);word-break:keep-all;overflow-wrap:break-word}
main{max-width:1000px;margin:0 auto;padding:40px 22px 90px}
h1{font-size:40px;line-height:1.3;margin:12px 0 8px;letter-spacing:-.02em}h1 span{font-weight:400;color:var(--mut);font-size:24px;margin-left:4px}
@media (max-width:600px){h1 span{display:block;font-size:19px;margin:0}}
h2{font-size:25px;margin:56px 0 8px;padding-top:18px;border-top:1px solid var(--line)}h3{font-size:17px;margin:30px 0 8px}
p{margin:6px 0 12px}.lead{font-size:19px;max-width:44em}.note{color:var(--mut);font-size:14.5px}em{font-style:normal;color:var(--acc)}a{color:inherit}
svg.b{width:${((2.5 * CELL.w) / CELL.h).toFixed(2)}em;height:2.5em;fill:none;stroke:currentColor;stroke-width:${STROKE};stroke-linecap:round;stroke-linejoin:round;display:block;margin:0 auto}
.bs{display:inline-flex}.bs svg.b{margin:0}.g{color:var(--acc)}.h{color:var(--head)}.logo{display:flex;gap:10px;font-size:54px}.logo svg{margin:0}
.try{display:block;width:100%;margin:10px 0 6px;padding:14px 18px;font:48px/1.35 Luyan,system-ui,sans-serif;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:12px;resize:vertical}
.try:focus{outline:2px solid var(--acc);outline-offset:1px}
code{font:13.5px ui-monospace,Menlo,monospace;background:var(--card);border:1px solid var(--line);border-radius:5px;padding:1px 5px}
.why{padding-left:20px;max-width:50em}.why li{margin:7px 0}
.ex{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(430px,100%),1fr))}.hero{margin:22px 0 26px;grid-template-columns:1fr}
.s{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px 6px}.s p{color:var(--mut);margin:4px 0 8px}
.l{display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px 5px;font-size:20px}
.w{display:inline-flex;flex-direction:column;align-items:center;min-width:2.3em;text-align:center}
.w b,.card b{font-size:14px;font-weight:600;line-height:1.5;color:var(--fg)}.w small,.card small{font-size:11.5px;line-height:1.3;color:var(--mut);white-space:nowrap}
.w.g small{color:var(--acc)}.brk{width:18px}.brk:first-child{display:none}
.name{display:flex;align-items:center;height:2.5em;padding:0 8px;border:1.5px dashed var(--line);border-radius:8px;font-size:.8em}
.rule{display:flex;flex-wrap:wrap;gap:12px 30px}.rule>div{display:flex;flex-wrap:wrap;gap:6px}
.card{display:inline-flex;flex-direction:column;align-items:center;justify-content:flex-end;min-width:3.2em;padding:10px 8px 6px;background:var(--card);border:1px solid var(--line);border-radius:10px;font-size:26px}
.card.no{background:none;border-style:dashed;color:var(--mut)}.card.no b{color:var(--mut);text-decoration:line-through}
.build{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 16px}.build i{font-style:normal;color:var(--mut);font-size:22px}.gap{width:34px}
footer{margin-top:56px;padding-top:18px;border-top:1px solid var(--line);color:var(--mut);font-size:14.5px}
.scroll{overflow-x:auto}table{border-collapse:collapse}
.big{font-size:24px;min-width:640px}.big td,.big th{border:1px solid var(--line);padding:9px 10px 6px;text-align:center;vertical-align:top;background:var(--card)}
.big th{font-weight:500;font-size:22px;background:transparent}.big tr:first-child th{font-size:14px;color:var(--mut)}
.big td b{display:block;font-size:14px}.big td small,.big th small{display:block;font-size:11.5px;color:var(--mut);line-height:1.4}
.two{display:grid;gap:0 40px;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))}.two h3{margin-top:18px}
.num{width:100%;font-variant-numeric:tabular-nums}.num th,.num td{border-bottom:1px solid var(--line);padding:7px 4px;text-align:right;font-weight:400}.num th:first-child{text-align:left}
.num .top th,.num .top td{color:var(--mut);font-size:13.5px}.num .me th,.num .me td{font-weight:700;color:var(--acc)}
`
