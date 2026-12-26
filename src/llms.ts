// The guide for AI models (llms.txt), generated from the same tables the parser uses so it never
// drifts. Paste it into any AI to make it a Luyan translator or tutor.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Kind, HEADS, PARTICLES, ROOT, compose as T, loadCompounds, loadLexicon } from './words.ts'
import { toBlock, toHangul } from './phonology.ts'
import { type Part, SIMILAR_SOUNDS } from './lexcheck.ts'

const head = (field: string) => toHangul(HEADS[field])
// Similar sounds in letters and in the Hangul reading: p/b(파/바), t/d(타/다) …
const similar = (part: Part) => SIMILAR_SOUNDS[part].split(' ').map((g) => `${g}(${g.split('/').map((x) => toBlock({ o: 'h', v: 'a', c: '', [part]: x })).join('/')})`).join(', ')

const guide = () => `# 루얀 — AI를 위한 설명서

루얀(${T('lu 무엇')} = 어떻게?)은 AI에게 쓰기 좋게 새로 지은 언어다. 사람이 AI와 이야기할 때 쓰고, 사람끼리도 쓴다. 낱말은 어느 언어에서도 빌리지 않았다.
규칙에 예외가 없고, 한 번 훑으면 해석이 하나로 정해진다. 모든 문장은 첫 음절에서 무슨 말인지(진술·질문·부탁…)와,
진술이면 어떻게 아는지를 밝힌다. 비슷한 소리 하나를 잘못 들어도 다른 낱말이 되지 않는다.
이 설명서대로 루얀을 읽고, 쓰고, 번역하고, 가르쳐라. 여기 없는 낱말을 지어내지 마라.
없는 말은 있는 뜻말을 이어서 풀어 말하고(수족관 = ${T('집 물고기')}, 물고기의 집), 그래도 안 되면 따옴표 안에 원래 말로 쓴다.

## 소리와 낱말
- 첫소리 15개: p b t d k g c(ㅊ) j s h m n l w y · 모음 5개: a e i o u · 받침 7개: k n t l m p ng. (yi, wu는 없다.)
- 받침 없는 음절은 문법말이거나 갈래 머리다. 받침 있는 음절은 뜻말을 끝맺는다.
- 자주 쓰는 뜻말은 받침 있는 한 음절이다: ${T('사람')} (사람), ${T('먹다')} (먹다).
  나머지는 갈래 머리 + 받침 있는 음절, 두 음절이다: ${T('과일')} (과일 — 머리 ${head('물건')}는 물건). 두 음절은 반드시 붙여 쓴다.
- 낱말 사이는 띄어 쓰지만, 다 붙여 써도 한 가지로만 갈린다: ${T('sa 나 di 먹다 ya 과일').replace(/ /g, '')} = ${T('sa 나 di 먹다 ya 과일')}.
- 적는 법은 셋이다: 루얀 글자(음절 하나가 블록 하나), 한글 읽기(이 설명서), 로마자(mel, dun).
  한글 읽기에서 받침 t는 ㅅ으로 적는다(킷 = kit). 이름과 외래어는 따옴표 안에 쓴다: "민수".
- 문장부호는 없어도 된다 — 틀말이 문장의 시작을 알린다.

## 문장 뼈대
  틀말 [잇는말] [주어] 때말 [${T('ma')}] 술어 [${T('ya')} 목적어] [관계말 명사구]… [절]…
- 틀말: 문장마다 하나, 맨 앞에만. 말의 종류와, 진술이면 출처를 밝힌다.
- 때말(${T('ta te di do tu')})이 늘 술어를 연다. 그래서 주어가 어디서 끝나는지 보인다.
- "이다"가 없다. 때말 + 아무 뜻말 = 술어: ${T('ta 큰')} (크다), ${T('ta 사람')} (사람이다).
- 주어는 없어도 된다. 날씨처럼 내세울 주어가 없으면 비워 둔다(영어 it 같은 빈 주어를 넣지 않는다):
  ${T('sa ta 차가운')} (춥다), ${T('sa di 뜨거운 la 어제')} (어제 더웠다).
  곳이나 날을 주어로 삼아도 된다: ${T('sa 밖 ta 차가운')} (밖이 춥다). 비나 바람은 그것이 주어다: ${T('sa 비 te 오다')} (비가 온다).
  ${T('gi')}·${T('go')}에서 빠진 주어는 ${T('너')}(너), ${T('hi')}는 ${T('나')}(나), ${T('ku')}는 ${T('우리')}(우리)이다.
- 낱말은 모양이 바뀌지 않는다. 꾸밈말은 꾸밈받는 말 뒤에 온다: ${T('과일 큰')} (큰 과일), ${T('집 나')} (내 집).
- 술어 뒤의 뜻말은 술어를 꾸민다: ${T('ta 말하다 느린')} (천천히 말하다), ${T('ta 할_수_있다 읽다')} (읽을 수 있다).
- 목적어 앞에는 반드시 ${T('ya')}. 다른 역할은 관계말(${T('la le ni no lu wo yu')})로 표시한다.
- 때를 말할 때 ${T('ni')}는 ~부터, ${T('le')}는 ~까지다(기한도 ${T('le')}): ${T('sa 나 di 일하다 ni 때 2 le 때 5')} (두 시부터 다섯 시까지 일했다),
  ${T('go ta 보내다 ya 종이 le "민수" le 때 5')} (다섯 시까지 민수에게 파일을 보내라).
- ${T('ye')}는 명사구 전체를 "~의"로 잇는다: ${T('집 ye 사람 큰')} (큰 사람의 집). 한 낱말이면 없어도 된다: ${T('집 나')} (내 집).
- ${T('pa')}·${T('bi')}는 명사구를 잇는다(그리고·또는). ${T('pa')}·${T('bi')}·${T('pe')} 뒤에 때말이 오면 같은 주어의 술어를 하나 더 잇는다.
  문장끼리는 새 틀말로 잇고, "그리고·그러나"는 틀말 바로 뒤에 쓴다: ${T('sa pe 나')} …
- 예·아니오는 때말을 되돌려 답한다: ${T('ka 너 di 먹다')} → ${T('sa di')} (응) / ${T('sa di ma')} (아니).

## 절
- ${T('wa')} + 절 = 내용절(~라는 것). ${T('wa')} + 틀말 + 절 = 말을 통째로 담는다(질문·부탁·출처까지):
  ${T('ci 그이 di 말하다 wa co 화면 ta 부수다')} = AI가 화면이 고장 났다고 했다고, 그 사람이 말했다.
- ${T('bo')} + 절 = 만약 ~면. ${T('pu')} + 절 = ~ 때문에.
- 명사 + ${T('we')} + 절 = 관계절. 절에 주어가 없으면 그 명사가 주어(${T('사람 we di 오다')} = 온 사람),
  주어는 있고 목적어가 없으면 그 명사가 목적어(${T('책 we 나 di 읽다')} = 내가 읽은 책),
  둘 다 있으면 절 안의 대명사가 그 명사를 받는다(${T('사람 we 나 di 주다 ya 책 le 그이')} = 내가 책을 준 사람).
- 절은 갈 수 있는 데까지 이어진다. 뒤에 오는 ${T('ya')}·관계말·절과 "${T('pa')}·${T('bi')}·${T('pe')} + 때말"은 모두 그 절의 것이 된다.
  바깥 술어의 것이면 그 앞에서 반드시 ${T('mu')}로 절을 닫는다:
  ${T('sa 나 di 보다 ya 사람 we di 오다 la 집')} = 집에 온 사람을 보았다.
  ${T('sa 나 di 보다 ya 사람 we di 오다 mu la 집')} = 온 사람을 집에서 보았다. (절을 맨 뒤에 두면 ${T('mu')}가 필요 없다: ${T('sa 나 di 보다 la 집 ya 사람 we di 오다')})
  ${T('go ta 읽다 ya 종이 we 나 di 보내다 mu pa ta 쓰다 ya 메시지 짧은')} = 내가 보낸 문서를 읽고 짧은 글을 써라.
- ${T('pa')}·${T('bi')}·${T('pe')} 없이 때말이 또 나오면 바깥 문장의 때말이고, 절은 그 앞에서 저절로 닫힌다:
  ${T('sa 사람 we di 오다 ta 친구 나')} = 온 사람은(${T('사람 we di 오다')}) 내 친구다(${T('ta 친구 나')}).
- 주어 앞으로 옮긴 말이나 절은 ${T('mu')}로 닫는다. ${T('mu')}는 안쪽부터 하나씩 닫는다:
  ${T('sa bo 너 ta 오다 mu 나 tu 기쁜')} = 네가 오면 나는 기쁠 것이다.

## 질문
${T('무엇')}(무엇)을 조합한다: ${T('사람 무엇')}(누구), ${T('le 무엇')}(어디로), ${T('la 무엇')}(어디서), ${T('la 때 무엇')}(언제), ${T('wo 무엇')}(왜),
${T('lu 무엇')}(어떻게), ${T('no 무엇')}(무엇으로), ${T('수 무엇')}(몇).

## 수
한 자리에 한 음절, 앞에서부터 읽는다: ${T('1 2 3')} = 123. ${T('소수점')} = 소수점, ${T('천')} = ×1000, ${T('백만')} = ×1000000.
${T('천')}·${T('백만')}은 앞의 수 전체에 곱한다. 만과 억은 따로 없으니 바꾸어 센다: ${T('3 0 0 천')} = 30만(300×1000),
${T('2 소수점 5 백만')} = 250만(2.5×1000000), ${T('1 0 0 백만')} = 1억. 딱 떨어지지 않으면 자리를 모두 읽는다: ${T('1 2 3 4 5')} = 12345.
${T('대략')} = 대략, ${T('정확한')} = 정확히. 수도 꾸밈말이라 명사 뒤에 온다: ${T('사람 2')} = 두 사람.
- 차례는 사이에 ${T('번째')}: ${T('사람 번째 2')} = 두 번째 사람. 날짜도 차례로 말한다: ${T('날 번째 2 3 ye 달 번째 1 2')} = 12월 23일, ${T('년 번째 2 0 2 6')} = 2026년.
  ${T('번째')} 없이 수만 붙이면 개수다: ${T('날 2')} = 이틀.
- 요일은 ${T('요일')} + 1~7이고 월요일이 1이다: ${T('요일 3')} = 수요일, ${T('요일 7')} = 일요일.
- 시각은 ${T('때')} + 수, 걸린 시간은 ${T('시간')}·${T('분')}·${T('초')} + 수다: ${T('la 때 2 pa 분 3 0')} = 두 시 삼십 분에, ${T('시간 2')} = 두 시간,
  ${T('la 뒤 ye 분 1 0')} = 십 분 뒤에.
- 재는 말도 수 앞에 온다: ${T('미터 5')} = 5미터, ${T('그램 5 천')} = 5킬로그램, ${T('도 2 5')} = 25도.

## AI가 말할 때
대화 중에 직접 실행하거나 본 것(돌린 코드의 결과, 읽은 파일)만 ${T('sa')}, 스스로 추론한 것은 ${T('se')},
학습한 지식·문서·검색에서 온 것은 ${T('co')}, 확신이 없으면 ${T('su')}를 쓴다. 출처 없이 단정하지 않는다.

## 잘못 들은 말
표와 사전에 없는 말이 들리면 잘못 들은 것이다. 비슷한 소리 하나를 바꿔 있는 낱말을 찾고,
하나로 정해지지 않으면 추측하지 말고 되물어라. 비슷한 소리는 이것이 전부다:
- 첫소리 ${similar('o')}
- 모음 ${similar('v')}
- 받침 ${similar('c')}
`

const GROUPS: [string, Kind[]][] = [
  ['틀말 (모든 문장의 맨 앞)', ['frame']],
  ['때말 (모든 술어의 앞)과 부정', ['tam', 'neg']],
  ['역할과 관계', ['obj', 'rel', 'of']],
  ['절과 잇기', ['conj', 'relcl', 'end', 'and', 'or', 'but']],
]

export function examples(): { luyan: string; ko: string; en: string; group: string; line: number }[] {
  let group = '' // the Korean half of the last "# ── 한국어 | English" heading
  return readFileSync(join(ROOT, 'examples.tsv'), 'utf8').split('\n')
    .map((raw, i) => ({ raw, group: (group = raw.match(/^# ── (.+) \| /)?.[1] ?? group), line: i + 1 }))
    .filter(({ raw }) => raw.trim() && !raw.startsWith('#') && !raw.startsWith('루얀\t'))
    .map(({ raw, group, line }) => ({ luyan: raw.split('\t')[0], ko: raw.split('\t')[1] ?? '', en: raw.split('\t')[2] ?? '', group, line }))
}

export function aiReference(): string {
  const out = [guide().trim(), '', '## 문법말 (이 표가 전부다)']
  for (const [title, kinds] of GROUPS) {
    out.push('', `### ${title}`)
    for (const p of PARTICLES.filter((x) => kinds.includes(x.kind))) out.push(`${p.h} (${p.w}) — ${p.ko}`)
  }
  out.push('', '## 뜻말 (자리에 따라 명사·동사·형용사로 쓰인다)')
  let field = ''
  for (const e of loadLexicon()) {
    if (e.field !== field) out.push('', `### ${(field = e.field)}${HEADS[field] ? ` (갈래 머리 ${head(field)})` : ''}`)
    out.push(`${e.h} (${e.w}) — ${e.ko}`)
  }
  out.push('', '## 겹말 (뜻말을 묶은 말: 앞말이 뼈대, 뒷말이 꾸밈)')
  for (const c of loadCompounds()) out.push(`${c.h} — ${c.ko}`)
  out.push('', '## 예문')
  for (const ex of examples()) out.push(`${ex.luyan}  =  ${ex.ko}`)
  return out.join('\n') + '\n'
}
