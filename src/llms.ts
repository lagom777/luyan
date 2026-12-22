// The guide for AI models (llms.txt), generated from the same tables the parser uses so it never
// drifts. Paste it into any AI to make it a Luyan translator or tutor.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Kind, HEADS, PARTICLES, ROOT, compose as T, loadCompounds, loadLexicon } from './words.ts'
import { toHangul } from './phonology.ts'

const head = (field: string) => toHangul(HEADS[field])

const guide = () => `# 루얀 — AI를 위한 설명서

루얀(${T('lu 무엇')} = 어떻게?)은 AI 시대를 위해 새로 만든 사람의 언어다. 어떻게 아는지부터 밝히는 말이라는 뜻이다. 낱말은 어느 언어에서도 빌리지 않고 새로 지었다.
규칙에 예외가 없고, 한 번 훑으면 해석이 하나로 정해진다. 모든 문장은 첫 음절에서 무슨 말인지(진술·질문·부탁…)와,
진술이면 어떻게 아는지를 밝힌다. 비슷한 소리 하나를 잘못 들어도 다른 낱말이 되지 않는다.
이 설명서대로 루얀을 읽고, 쓰고, 번역하고, 가르쳐라. 여기 없는 낱말을 지어내지 마라.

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
- 낱말은 모양이 바뀌지 않는다. 꾸밈말은 꾸밈받는 말 뒤에 온다: ${T('과일 큰')} (큰 과일), ${T('집 나')} (내 집).
- 술어 뒤의 뜻말은 술어를 꾸민다: ${T('ta 말하다 느린')} (천천히 말하다), ${T('ta 할_수_있다 읽다')} (읽을 수 있다).
- 목적어 앞에는 반드시 ${T('ya')}. 다른 역할은 관계말(${T('la le ni no lu wo yu')})로 표시한다.
- ${T('ye')}는 명사구 전체를 "~의"로 잇는다: ${T('집 ye 사람 큰')} (큰 사람의 집).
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
- 절은 갈 수 있는 데까지 이어진다. ${T('mu')}로 일찍 닫는다. 주어 앞으로 옮긴 말이나 절은 ${T('mu')}로 닫는다:
  ${T('sa bo 너 ta 오다 mu 나 tu 기쁜')} = 네가 오면 나는 기쁠 것이다.

## 질문
${T('무엇')}(무엇)을 조합한다: ${T('사람 무엇')}(누구), ${T('le 무엇')}(어디로), ${T('la 무엇')}(어디서), ${T('la 때 무엇')}(언제), ${T('wo 무엇')}(왜),
${T('lu 무엇')}(어떻게), ${T('no 무엇')}(무엇으로), ${T('수 무엇')}(몇).

## 수
한 자리에 한 음절, 앞에서부터 읽는다: ${T('1 2 3')} = 123. ${T('소수점')} = 소수점, ${T('천')} = ×1000, ${T('백만')} = ×1000000.
${T('대략')} = 대략, ${T('정확한')} = 정확히. ${T('사람 2')} = 두 사람.

## AI가 말할 때
대화 중에 직접 실행하거나 본 것(돌린 코드의 결과, 읽은 파일)만 ${T('sa')}, 스스로 추론한 것은 ${T('se')},
학습한 지식·문서·검색에서 온 것은 ${T('co')}, 확신이 없으면 ${T('su')}를 쓴다. 출처 없이 단정하지 않는다.

## 잘못 들은 말
표와 사전에 없는 음절이 들리면 잘못 들은 것이다. 비슷한 소리(ㅍ/ㅂ, ㅔ/ㅣ, 받침 ㄴ/ㅁ …) 하나를 바꿔 있는 낱말을 찾고,
하나로 정해지지 않으면 추측하지 말고 되물어라.
`

const GROUPS: [string, Kind[]][] = [
  ['틀말 (모든 문장의 맨 앞)', ['frame']],
  ['때말 (모든 술어의 앞)과 부정', ['tam', 'neg']],
  ['역할과 관계', ['obj', 'rel', 'of']],
  ['절과 잇기', ['conj', 'relcl', 'end', 'and', 'or', 'but']],
]

export function examples(): { luyan: string; ko: string; en: string; line: number }[] {
  return readFileSync(join(ROOT, 'examples.tsv'), 'utf8').split('\n')
    .map((raw, i) => ({ raw, line: i + 1 }))
    .filter(({ raw }) => raw.trim() && !raw.startsWith('#') && !raw.startsWith('루얀\t'))
    .map(({ raw, line }) => ({ luyan: raw.split('\t')[0], ko: raw.split('\t')[1] ?? '', en: raw.split('\t')[2] ?? '', line }))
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
