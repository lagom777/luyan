// The introduction page, in Korean and in English: a box to type in with the font, the dictionary, the
// script chart, the tables of grammar words and class heads, the measurements and the examples, all
// drawn in the Luyan script. Built from the same tables as everything else, so it cannot drift.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Syl, CODAS, VOWELS, roman, syllabify, toBlock, toRoman } from './phonology.ts'
import { BAND, CELL, STROKE, blockBody, blockId } from './glyph.ts'
import { buildFont } from './font.ts'
import { FIELD_EN, HEAD_FIELD, type Lang, PARTICLE, PARTICLES, ROOT, byGloss, compose, lexicon, loadCompounds, loadLexicon } from './words.ts'
import { NOISY, isIn } from './lexcheck.ts'
import { aiTest, misheard, numbers, samples } from './measure.ts'
import { tokenize } from './parser.ts'
import { gloss, reading } from './render.ts'
import { type Word, browse, finder } from './find.ts'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const SOUND: Record<string, string> = { p: 'ㅍ', b: 'ㅂ', m: 'ㅁ', t: 'ㅌ', d: 'ㄷ', n: 'ㄴ', k: 'ㅋ', g: 'ㄱ', ng: 'ㅇ받침', c: 'ㅊ', j: 'ㅈ', s: 'ㅅ', h: 'ㅎ', l: 'ㄹ', w: 'w (와·위)', y: 'y (야·유)', a: 'ㅏ', e: 'ㅔ', i: 'ㅣ', o: 'ㅗ', u: 'ㅜ' }
// For English readers: only the letters that do not sound the way they look.
const SOUND_EN: Record<string, string> = { ng: 'at the end', c: '“ch”', a: '“ah”', e: '“eh”', i: '“ee”', o: '“oh”', u: '“oo”' }
const REPO = 'https://github.com/lagom777/luyan'
const SITE = 'https://lagom777.github.io/luyan/'
const GUIDE = `${SITE}llms.txt`
const FONT = `${REPO}/raw/main/${encodeURI('루얀.ttf')}`
const COUPE = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6984970'

// The first three sentences a visitor sees, here and in the README.
export const FIRST: { spec: string; ko: string; en: string }[] = [
  { spec: 'go ta 지우다 ya 종이 이것', ko: '이 파일을 지워.', en: 'Delete this file.' },
  { spec: 'sa 그AI di 쓰다 ya 메시지 이것', ko: '이 메시지는 AI가 썼어.', en: 'The AI wrote this message.' },
  { spec: 'su 그AI ta 틀림. gi ta 확인하다 다시', ko: 'AI가 틀린 것 같아. 다시 확인해 줘.', en: 'I think the AI is wrong. Please check again.' },
]
// Rows of the grammar table: the consonant before a·e·u, its partner before i·o.
const FAMILY: [string, string][] = [['s', 'c'], ['k', 'g'], ['', 'h'], ['t', 'd'], ['l', 'n'], ['y', 'w'], ['p', 'b'], ['w', ''], ['m', '']]
const HEAD_ROWS = ['b', 'g', 'j', 'n', 'd']
const LANGUAGE_EN: Record<string, string> = { 루얀: 'Luyan', 한국어: 'Korean', 중국어: 'Mandarin', 영어: 'English', 스페인어: 'Spanish', 일본어: 'Japanese' }
// Compounds shown on the page.
const PAIRS = ['때 꽃', '문 빛', '옷 발', '아이 작은', '엄마 부모', '차 날다', '돌 물', '별 땅', '방 움직이다']
const NAME_EN: Record<string, string> = { 민수: 'Minsu', 한국: 'Korea', 파이: 'pi' }

// Everything the page says, with what it needs to say it: R gives a phrase as it is read.
type Facts = { n: Record<string, string>; R: (spec: string) => string; eat: string; typed: string; bus: string }
const TEXT = {
  ko: ({ n, R, eat, typed, bus }: Facts) => ({
    title: '루얀 — AI에게 쓰기 좋은 언어', name: '루얀', tagline: 'AI에게 쓰기 좋은 언어',
    about: '시키는 말인지 묻는 말인지, 그 말을 어떻게 아는지가 첫 음절에 나오는 새 언어. 글자와 예문을 보고, 직접 써 보고, 쓰던 AI에게 가르칠 수 있다.',
    lead: `AI에게 쓰기 좋은 언어를 만들어 보라고 해서, AI가 새로 지은 언어다. 시키는 말인지 묻는 말인지, 그 말을 어떻게 아는지가 <b>첫 음절</b>에 나온다. 사람끼리 써도 된다.\n글자도 낱말도 어느 나라 말에서 빌리지 않았다. 이름 <b>${R('lu 무엇')}</b>은 이 말로 “어떻게?”라는 뜻이다.`,
    why: '왜 AI에게 쓰기 좋은가',
    acts: ['시키는 말인지 묻는 말인지 첫 음절에 나온다', '한국어로 “이 파일 지워”라고 쓰면 지우라는 말인지, 지우느냐고 묻는 말인지 헷갈릴 수 있다. 루얀은 <b>맨 앞의 한 음절</b>이 다르다.'],
    act: [['go', '이 파일 지워.', '지시'], ['gi', '이 파일 지워 줘.', '부탁'], ['ka', '이 파일 지워?', '질문'], ['ku', '이 파일 지우자.', '권유']],
    sources: ['AI의 말이 확인한 것인지 짐작인지 보인다', '무엇이 어떻다고 말하려면 <b>어떻게 아는지</b> 다섯 가지 가운데 하나를 골라야 한다. 고르지 않으면 문장이 되지 않는다. AI가 답할 때도, 사람이 말할 때도 똑같다.'],
    source: [['sa', '이 코드에 오류가 있어.', '직접 돌려 봤다'], ['se', '이 코드에 오류가 있나 봐.', '결과를 보고 미루어 안다'], ['ci', '이 코드에 오류가 있대.', '사람에게 들었다'], ['co', '이 코드에 오류가 있다고 나와.', 'AI·검색·기록이 그렇다고 한다'], ['su', '이 코드에 오류가 있을지도 몰라.', '짐작이다']],
    slip: ['잘못 들으면 알아챈다', `비슷한 소리 하나만 다른 두 낱말이 없다. 아래는 <b>${eat}</b>(먹다)의 소리 하나를 비슷한 소리로 잘못 들은 경우 전부인데, 어느 것도 루얀 낱말이 아니다. 그래서 듣는 사람도 AI도 잘못 들은 것을 알고 되물을 수 있다.`],
    plain: ['해석이 하나이고 외울 것이 적다', `누가 무엇을 어디서 했는지가 모두 표시되어, 사람이 읽어도 기계가 읽어도 같은 구조가 나온다. 문법말은 ${n.문법말}개뿐이고 활용·복수·성별·높임말이 없다. 자주 쓰는 뜻말 ${n.짧은말}개는 한 음절이다.`],
    ask: ['AI에게 써 보기', `쓰던 AI에게 아래 글을 붙여 넣으면 된다. 문법, 낱말 전체, 예문이 <a href="${GUIDE}">설명서 한 파일</a>에 들어 있다.`, `${GUIDE} 를 읽고 나와 루얀으로 이야기해 줘. 네 말에는 한국어 뜻을 같이 적어 줘.`, '복사', '복사했다', '웹 주소를 열지 못하는 AI에게는 설명서 내용을 통째로 붙여 넣는다.'],
    works: ['정말 되나', '루얀을 처음 보는 AI에게 설명서만 주고, 설명서에 없는 새 문장으로 시험했다(2026년 12월 23일, 낱말이 287개일 때).', '루얀을 읽고 한국어로 옮기기', '한국어를 루얀으로 옮기기', '소리 하나가 잘못 적힌 낱말 짚어 내기', '제대로 적힌 문장은 의심하지 않기', `문제는 루얀을 지은 쪽이 냈고, 말소리가 아니라 글로 본 시험이다. 다른 회사의 AI로는 아직 해 보지 않았다. 문제와 답은 <a href="${REPO}/blob/main/ai-test.tsv">ai-test.tsv</a>에 모두 있다.`],
    tryIt: ['글자로 써 보기', `아래 칸에 <b>한글 자판으로 읽는 법을 치면</b> 루얀 글자로 보인다. 로마자(<code>${toRoman(typed)}</code>)로 쳐도 같은 글자가 된다.\n글꼴 <a href="${FONT}"><code>루얀.ttf</code></a>가 하는 일이 이것이고, 글꼴을 깔면 다른 프로그램에서도 이렇게 쓴다.`, '루얀 써 보기', '친 글(읽는 법): '],
    dict: ['사전', `뜻말 ${n.뜻말}개, 겹말 ${n.겹말}개, 문법말 ${n.문법말}개가 모두 있다. 한국어로도, 영어로도, 루얀으로도 찾을 수 있다. 루얀 문장을 붙여 넣으면 낱말마다 뜻이 나온다.`, `버스 · bus · ${bus}`, '예문'],
    found: { near: '꼭 맞는 말은 없다. 가장 가까운 말은 이것이다.', none: '찾지 못했다. 으뜸꼴(가다, 크다)이나 비슷한 말로 다시 찾아 본다. 그래도 없으면 있는 말을 이어서 풀어 말하거나, 따옴표 안에 원래 말로 쓴다.', more: '#개 더 보기' },
    script: ['글자', '한 블록이 한 음절이다. 위에서 아래로 <b>첫소리 · 모음 · 받침</b>을 쌓는다. 받침은 같은 글자를 <b>뒤집어서</b> 아래에 받친다.'],
    parts: ['첫소리', '모음', '받침 (뒤집힘)', '나', '문법말: 직접 아는 진술'],
    letters: ['첫소리 글자 열여섯', '같은 자리의 소리는 같은 모양이다. <b>점 하나를 찍으면 울림소리</b>(p→b, t→d, k→g, c→j), <b>열린 쪽을 막으면 콧소리</b>(p→m, t→n, k→ng). ng는 받침으로만 쓴다.', 'y와 w는 모음 i·u 표시를 크게 키운 것이다(세로획, 동그라미).'],
    vowels: ['모음 표시 다섯', 'a는 가로획. 앞모음은 세로획(i 하나, e 둘), 뒷모음은 점(u 하나, o 둘).'],
    finals: '받침 일곱',
    grammar: ['문법말 — 이 표가 전부다', '<b>자음이 갈래</b>를, <b>모음이 그 안의 하나</b>를 고른다. 자음은 둘씩 짝이어서 ㅏ·ㅔ·ㅜ 앞에는 첫째가, ㅣ·ㅗ 앞에는 짝이 온다. 그래서 과거 <b>디</b>를 <b>티</b>나 <b>데</b>로 잘못 들어도 다른 문법말이 되지 않는다.'],
    families: ['진술 — 어떻게 아는가', '답이나 행동을 구함', '내 약속과 마음', '때 (술어를 연다)', '자리와 관계', '대상과 관계', '잇기', '절', '부정, 절 닫기'],
    words: ['뜻말과 갈래 머리', `자주 쓰는 뜻말은 받침 있는 한 음절이다(<b>${R('사람')}</b> 사람, <b>${R('물')}</b> 물). 나머지는 앞에 <b>갈래 머리</b>가 붙는다. 머리만 들어도 무엇에 관한 말인지 알고, 머리를 놓치면 남은 음절은 낱말이 아니다.`, '머리: 물건', '혼자서는 없는 말', '빈자리'],
    pairs: ['둘을 이으면 새 말', `앞말이 뼈대이고 뒷말이 꾸밈이다. 뜻말 ${n.뜻말}개를 이어 이런 겹말을 ${n.겹말}개 만들어 두었다.`],
    heads: ['세상에 있는 것', '하는 일과 쓰는 것', '머릿속', '어떠한가, 얼마인가', '어디, 언제'],
    digits: ['수', '한 자리에 한 음절, 앞에서부터 읽는다. 열 개가 서로 뚜렷하게 두 소리 이상 다르다.'],
    best: ['가장 효율적인 언어인가?', '그렇게 말할 수는 없다. 잰 것은 이만큼이다. <b>소리 수</b>(자음·모음 하나씩)가 음절 수보다 말하는 시간에 가깝다.'],
    sizes: ['인권선언 1조', '언어', '음절', '소리', '한국어와', '글', '루얀 소리', '한국어 소리', `예문 ${n.예문}개`, '북풍과 해'],
    slips: ['한 군데를 잘못 듣고도 모르는 비율', '비슷한 소리 (ㅍ/ㅂ, ㅔ/ㅣ, 받침 ㄴ/ㅁ …)', '시끄러우면 헷갈리는 소리까지 (ㅍ/ㅌ/ㅋ …)', '아무 소리나', '받침 하나를 놓침', '음절 하나를 통째로 놓침'],
    honest: `선언문 같은 글은 짧지만, 날마다 쓰는 짧은 말은 한국어보다 길다(아래 “하루하루” 예문은 소리 수가 ${n.하루소리비}배). 주로 문장마다 어떻게 아는지와 언제인지를 말하기 때문이다. 루얀 번역은 루얀을 지은 쪽이 했으니 유리하게 나왔을 수 있고, 사람이 실제로 말하고 들어 본 적은 없다.\n언어마다 음절에 담는 정보와 말하는 빠르기가 맞바꿈이 되어 1초에 주고받는 정보는 39비트쯤으로 비슷하다는 연구도 있다(<a href="${COUPE}">Coupé 외, 2019</a>). 루얀이 노리는 것은 더 빠른 말이 아니라 <b>되묻지 않아도 되는 말</b>이다.`,
    sentences: ['문장', '블록 아래 첫 줄은 한글로 적은 읽는 법, 둘째 줄은 뜻이다. 색이 다른 낮은 블록이 문법말이다.', '견주어 본 글'],
    footer: `문법 전체, 사전, 글꼴, 문장 분석기는 <a href="${REPO}">github.com/lagom777/luyan</a>에 있다. 누구나 자유롭게 쓸 수 있다(MIT).`,
  }),
  en: ({ n, R, eat, typed, bus }: Facts) => ({
    title: 'Luyan — a language for talking to AI', name: 'Luyan', tagline: 'a language for talking to AI',
    about: 'A new language whose first syllable says whether you are giving a command, asking or telling, and how you know. See the script, try writing it, and teach it to your AI.',
    lead: `An AI was asked to make a language that is good for talking to AI, and this is what it made. The <b>first syllable</b> says whether you are giving a command, asking or telling, and, if you are telling, how you know. People can use it with each other too.\nIts script and its words are borrowed from no other language. Its name, <b>${R('lu 무엇')}</b>, is Luyan for “how?”.`,
    why: 'Why it is good for talking to AI',
    acts: ['The first syllable tells a command from a question', 'Write “delete this file” without punctuation, and it could be a command or a question. In Luyan, the <b>first syllable</b> is different.'],
    act: [['go', 'Delete this file.', 'a command'], ['gi', 'Please delete this file.', 'a request'], ['ka', 'Delete this file?', 'a question'], ['ku', 'Let’s delete this file.', 'a suggestion']],
    sources: ['You can see whether an AI checked or guessed', 'To say that something is so, you have to pick one of <b>five ways of knowing it</b>. Without one, it is not a sentence. That goes for an AI’s answers and for yours.'],
    source: [['sa', 'There is an error in this code.', 'I ran it and saw it'], ['se', 'There must be an error in this code.', 'I worked it out from the result'], ['ci', 'I’m told there is an error in this code.', 'a person told me'], ['co', 'It says there is an error in this code.', 'an AI, a search or a record says so'], ['su', 'There may be an error in this code.', 'I’m guessing']],
    slip: ['You notice when you mishear', `No two words differ in just one similar sound. These are all the ways to hear one sound of <b>${eat}</b> (eat) as a similar one, and none of them is a Luyan word. So a listener, or an AI, knows that something went wrong and can ask again.`],
    plain: ['One reading, and little to memorize', `Who did what, to what, and where is always marked, so a person and a program find the same structure. There are ${n.문법말} grammar words, and no conjugation, plural, gender or honorifics. The ${n.짧은말} most common words are one syllable.`],
    ask: ['Use it with your AI', `Paste this into the AI you use. The grammar, every word and the examples are in <a href="${GUIDE}">one file</a>. The file is in Korean, but you can talk with the AI in English.`, `Read ${GUIDE} and talk with me in Luyan, written in Latin letters. Add the English meaning to everything you say.`, 'Copy', 'Copied', 'If your AI cannot open web addresses, paste in the contents of the file.'],
    works: ['Does it work?', 'AIs that had never seen Luyan were given that file and nothing else, and tested on new sentences (23 December 2026, when it had 287 words).', 'Read Luyan and say what it means', 'Write Luyan', 'Spot the word written with one wrong sound', 'Leave a correct sentence alone', `The questions were written by the makers of Luyan, and it was a test in writing, not in speech. AIs from other companies have not been tested yet. Every question and answer is in <a href="${REPO}/blob/main/ai-test.tsv">ai-test.tsv</a>.`],
    tryIt: ['Write it in the script', `Type in <b>ordinary letters</b>, such as <code>${toRoman(typed)}</code>, and it turns into the Luyan script. (Hangul works too.)\nThat is all the <a href="${FONT}">Luyan font</a> does. Install it and you can write Luyan in any program.`, 'Try writing Luyan', 'What you typed: '],
    dict: ['Dictionary', `All ${n.뜻말} words, ${n.겹말} pairs and ${n.문법말} grammar words are here. Look them up in English or in Luyan, or paste in a Luyan sentence to see what each word means.`, `bus · ${bus}`, 'In a sentence'],
    found: { near: 'No exact match. This is the closest.', none: 'Nothing found. Try the plain form of the word, or another word for it. If there is none, say it with the words there are, or write it in quotes as it is.', more: 'Show # more' },
    script: ['The script', 'One block is one syllable. Stack the <b>first sound, the vowel and the final sound</b> from top to bottom. A final sound is the same letter <b>turned upside down</b>.'],
    parts: ['first sound', 'vowel', 'final (upside down)', 'I, me', 'grammar word: I saw it myself'],
    letters: ['Sixteen letters', 'Sounds made in the same place share a shape. <b>Add a dot and it is voiced</b> (p→b, t→d, k→g, c→j). <b>Close the open side and it is nasal</b> (p→m, t→n, k→ng). ng only comes at the end.', 'y and w are the vowel marks of i and u, grown large (a stroke, a ring).'],
    vowels: ['Five vowel marks', 'a is a bar. Front vowels are strokes (one for i, two for e) and back vowels are dots (one for u, two for o).'],
    finals: 'Seven final sounds',
    grammar: ['Grammar words: this table is all of them', 'The <b>consonant picks the family</b> and the <b>vowel picks the member</b>. Consonants come in pairs: the first goes before a, e and u, its partner before i and o. So if you mishear the past tense <b>di</b> as <b>ti</b> or <b>de</b>, it never becomes another grammar word.'],
    families: ['statements: how you know', 'asking for an answer or an action', 'my promise, my feeling', 'tense (opens the predicate)', 'place and relation', 'object and relation', 'joining', 'clauses', 'not; end of a clause'],
    words: ['Content words and class heads', `The most common words are one closed syllable (<b>${R('사람')}</b> person, <b>${R('물')}</b> water). The others begin with a <b>head</b> that names their class. The head alone tells you what the word is about, and without its head the rest is not a word.`, 'head: things', 'not a word alone', 'free'],
    pairs: ['Two words make a new one', `The first is the core and the second describes it. The ${n.뜻말} words make ${n.겹말} of these so far.`],
    heads: ['what is in the world', 'doing and using', 'in the mind', 'what kind, how much', 'where, when'],
    digits: ['Numbers', 'One syllable per digit, read from the left. Any two of the ten differ clearly in two sounds or more.'],
    best: ['Is it the most efficient language?', 'Nobody can say that. This is what has been measured. The <b>number of sounds</b> (each consonant and vowel) is closer to speaking time than the number of syllables.'],
    sizes: ['Human Rights Declaration, Article 1', 'language', 'syllables', 'sounds', 'Next to Korean', 'text', 'Luyan sounds', 'Korean sounds', `${n.예문} example sentences`, 'The North Wind and the Sun'],
    slips: ['One thing misheard, and nobody notices', 'a similar sound (p/b, e/i, final n/m …)', 'also sounds that blur in noise (p/t/k …)', 'any sound at all', 'a final sound missed', 'a whole syllable missed'],
    honest: `Formal text is short, but short everyday sentences come out longer than in Korean (${n.하루소리비} times the sounds in the “Everyday life” examples below), mostly because every sentence also says how you know and when. The Luyan translations were made by the people who made Luyan, so they may flatter it, and nobody has yet spoken it in real life.\nLanguages seem to trade the information in a syllable against speed, and all end up near 39 bits a second (<a href="${COUPE}">Coupé et al., 2019</a>). Luyan is not after faster speech. It is after <b>speech you do not have to ask about twice</b>.`,
    sentences: ['Sentences', 'Under each block, the first line is how it is read and the second what it means. The low, colored blocks are grammar words.', 'The texts used for comparison'],
    footer: `The dictionary, the font, the full grammar and the sentence analyzer (these two in Korean for now) are at <a href="${REPO}">github.com/lagom777/luyan</a>. Free for anyone to use (MIT).`,
  }),
}
// The fable as the English page tells it (the Korean and Luyan versions are in texts.tsv).
const FABLE_EN = 'The North Wind and the Sun argued over which was the stronger. Just then a traveler came along in warm clothes. The two agreed that whoever first got the clothes off the traveler would be the stronger. The North Wind blew hard. But the harder the wind blew, the tighter the traveler closed the clothes. In the end the North Wind gave up. The Sun shone warmly. And the traveler quickly took the clothes off. The North Wind had to agree that the Sun was the stronger.'

// What else a word is looked up by, beside the meanings on its card.
export const ALSO = new Map(`옐 안녕하세요 안녕히 안전하다 safe
람 thank
핌 ok okay better best
단 많이
나핑 빨리 quick
나빌 천천히
제헵 재밌다 재미
제솝 싫다 미움
봅 틀리다 틀린 false
두솝 끝나다
굼 street
주눌 sing sang singing
가낫 smile smiled
네훕 빨강 빨간색
네릿 파랑 파란색
네촛 노랑 노란색
네왁 하양 하얀색
네룽 검정 검은색 까만
네펩 초록색 녹색
멜 나는 내 제 my mine
둔 네 니 your yours
윔 저희 our ours
묵 그녀 그들 him his her them their
쳉 이거 these
홉 그거 저거 those
핫 한
봉 두
툼 세
율 네
힌 children
캉 people
부쿨 men
부얌 women
베헹 feet
베작 teeth
타 am is are be
디 was were
투 will
마 don't doesn't isn't
겜 went gone goes going
툭 came became happen
녹 did does done doing made create
멩 ate eaten
가젬 drank
펫 slept
촉 saw seen
탈 heard
딤 said told spoke tell
몬 gave given
훔 got received
구빔 bought
구롬 sold
킹 knew known
욤 thought
훌 felt
구멤 lost
쿱 wrote written
팁 sent
솟 found met
긱 has had got
가펙 ran
가욜 sat
가퉁 stood
멥 support
가닙 relax
헥 solution
툴 tall
바농 wood
주왐 꿈꾸다
옙 살아있다
구룰 부서지다 망가지다
게홋 rope
구맙 spend
곤 bigger biggest
욧 smaller smallest
뎁 worse worst
제힛 기쁨 행복 즐거움 joy
제믹 슬픔
제탁 분노 anger
제훙 두려움 공포
제펠 외로움
제핍 고통
제켐 인내 patience
제린 운명 fate
제딩 건강
나멘 아름다움 멋있다 잘생기다 beauty
나딘 자유 freedom
나삼 위험
나폿 가늘다
자윤 믿음
두곡 전혀`.split('\n').map((x) => [x.split(' ')[0], x.split(' ').slice(1)]))

// Describing words are listed as they stand before a noun, and looked up in the dictionary form too:
// 큰 → 크다, 좋은 → 좋다, 쉬운 → 쉽다, 긴 → 길다, 하얀 → 하얗다. (행운 is luck, a noun.)
const DESCRIBING = /([가-힣][은한쁜픈된]|(?<!행)운|[있없]는|신나는|설레는|[빠이마다부으]른|[느어졸]린|[지미]친|멋진|잘생긴|살찐|화난|지난|놀란|비싼)$|^(큰|긴|먼|찬|센|빈|싼|짠|둥근|빨간|파란|노란|하얀)$/
function dictionaryForm(ko: string): string {
  if (/[은는]$/.test(ko)) return `${ko.slice(0, -1)}다`
  const [s, was, is] = /운$/.test(ko) ? [ko.slice(0, -1), '', 'ㅂ'] : [ko, 'ㄴ', /^(긴|먼|둥근)$/.test(ko) ? 'ㄹ' : /^(빨간|파란|노란|하얀)$/.test(ko) ? 'ㅎ' : '']
  const place = (coda: string) => (coda ? { ㄴ: 4, ㄹ: 8, ㅂ: 17, ㅎ: 27 }[coda]! : 0)
  return `${s.slice(0, -1)}${String.fromCharCode(s.charCodeAt(s.length - 1) - place(was) + place(is))}다`
}

// What may follow a Korean noun, and the stem of a Korean verb.
const AFTER = [
  '은|는|이|가|을|를|의|도|만|와|과|로|으로|에|에는|에서|에게|한테|께|(이)?랑|하고|까지|부터|보다|처럼|들|들이|들은|들을|님|(이)?야|이다|입니다|이에요|예요',
  '(ㅏ|ㅓ|어|아)?(ㅆ(다|었|어|습|는|던|고|지|으|네|을|나).*|요|서|도|봐(요)?|줘.*|주(세|십|시|고|면|는|ㄴ|ㄹ).*)?|ㄴ(다)?|ㅡㄴ(다)?|는(다)?|은|(ㄹ|을)(까|게|래)?(요)?|고|고(싶|있).*|지|지만|지(마|말|않).*|네(요)?|게|겠.*|던|자|기|(으)?면(서)?|(으)?러|(으)?려고|(으)?니까|(으)?세요|(으)?십시오|(으)?셨.*|ㅂ니다|ㅂ시다|습니다',
]

// The words of the page's dictionary and their classes. A pairing belongs to the class of its first word.
export function dictionary(lang: Lang): { words: Word[]; groups: string[]; after: string[] } {
  const en = lang === 'en'
  const fields = Object.keys(FIELD_EN)
  const entry = (h: string, w: string, ko: string, means: string): Word => {
    const field = lexicon().get(w.split(' ')[0])?.field
    const group = field ? fields.indexOf(field) : fields.length
    const also = ALSO.get(h) ?? []
    if (en) return [w, means, group, also.filter((x) => /^[a-z']+$/.test(x)).join(', ')]
    const forms = ko.replace(/\(.*?\)/g, '').split(/[;,]/).map((x) => x.trim()).filter((x) => DESCRIBING.test(x)).map(dictionaryForm)
    return [h, ko, group, [means, ...also, ...forms].join(', '), w]
  }
  const words = [
    ...loadLexicon().map((e) => entry(e.h, e.w, e.ko, e.en)),
    ...PARTICLES.map((p) => entry(p.h, p.w, p.ko, p.en)),
    ...loadCompounds().map((c) => entry(c.h, c.ws.join(' '), c.ko, c.en)),
  ]
  return { words, groups: en ? [...Object.values(FIELD_EN), 'grammar'] : [...fields, '문법말'], after: en ? ['', ''] : AFTER }
}

export function introPage(lang: Lang = 'ko'): string {
  const en = lang === 'en'
  const R = (spec: string) => (en ? toRoman(compose(spec)) : compose(spec))
  const say = (s: Syl) => (en ? roman(s) : toBlock(s))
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
    const bare = t.text.slice(1, -1)
    const top = t.syls ? blocks(t.syls, t.particle ? 'g' : '') : `<span class="name">${esc(bare)}</span>`
    const means = t.syls ? gloss(t, lang).replace(/[[\]"]/g, '') : en ? NAME_EN[bare] ?? bare : bare
    return `${t.kind === 'frame' ? '<i class="brk"></i>' : ''}<span class="w${t.particle ? ' g' : ''}">${top}<b>${t.syls ? reading(t, lang) : ''}</b><small>${esc(means)}</small></span>`
  }).join('')
  const card = (glyph: string, a: string, b: string) => `<span class="card">${glyph}<b>${a}</b><small>${b}</small></span>`
  const sound = (x: string) => (en ? SOUND_EN[x] ?? '' : SOUND[x])
  const letters = (names: string[]) => names.map((n) => card(n === 'ng' ? part('', '', 'ng') : part(n, '', ''), n, sound(n))).join('')
  const word = (g: string) => byGloss(g)!
  const syl = (w: string) => syllabify(w)![0]
  const name = (x: string) => (en ? x : SOUND[x].split(' ')[0])
  const column = (v: string) => `<th>${en ? v : `${v} · ${SOUND[v]}`}</th>`

  const lex = loadLexicon()
  const n = numbers()
  const typed = compose('sa 나 di 먹다 ya 과일 큰')
  const eat = word('먹다')
  const bus = loadCompounds().find((c) => c.gloss === '버스')!
  const t = TEXT[lang]({ n, R, eat: say(eat.syls![0]), typed, bus: en ? bus.ws.join(' ') : bus.h })

  const grid = FAMILY.map(([first, second], row) => `<tr><th><span class="bs">${[first, second].filter(Boolean).map((o) => part(o, '', '')).join('')}</span><small>${[first, second].filter(Boolean).map(name).join(' · ')}<br>${t.families[row]}</small></th>${VOWELS.map((v) => {
    const p = PARTICLE.get(('io'.includes(v) ? second : first) + v)
    const here = p && !(first === 'w' && v === 'o')
    return `<td>${here ? `${block(p.syl, 'g')}<b>${say(p.syl)}</b><small>${esc(en ? p.en.split(' — ').at(-1)! : p.evidence ?? p.ko.split(/ — | \(/)[0])}</small>` : ''}</td>`
  }).join('')}</tr>`).join('')
  const heads = HEAD_ROWS.map((o, row) => `<tr><th>${part(o, '', '')}<small>${name(o)}<br>${t.heads[row]}</small></th>${['a', 'e', 'u'].map((v) => {
    const field = HEAD_FIELD.get(o + v)
    const mine = lex.filter((e) => e.field === field && e.syls!.length === 2)
    return `<td>${field ? `${block(syl(o + v), 'h')}<b>${say(syl(o + v))} · ${en ? FIELD_EN[field] : field}</b><small>${mine.slice(0, 3).map((e) => (en ? `${e.w} ${e.glossEn}` : `${e.h} ${e.gloss}`)).join('<br>')}</small>` : `<small>${t.words[4]}</small>`}</td>`
  }).join('')}</tr>`).join('')
  const digits = Array.from({ length: 10 }, (_, d) => word(String(d))).map((e) => card(blocks(e.syls!), e.gloss, e.syls!.map(say).join(''))).join('')
  const pairs = PAIRS.map((spec) => {
    const c = loadCompounds().find((c) => c.h === compose(spec))!
    const parts = spec.split(' ').map(word)
    return card(`<span class="bs pair">${parts.map((e) => blocks(e.syls!)).join('')}</span>`, R(spec), `${parts.map((e) => (en ? e.glossEn : e.gloss)).join(' + ')} = ${en ? c.glossEn : c.gloss}`)
  }).join('')
  const wrong = misheard(eat.syls![0]).filter((x) => isIn(NOISY, x.slip)).map(({ wrong: s, slip: [, a, b] }) => `<span class="card${lex.some((e) => e.w === roman(s)) ? '' : ' no'}">${block(s)}<b>${say(s)}</b><small>${a} → ${b}</small></span>`).join('')

  const row = (cells: (string | number)[], cls = '') => `<tr class="${cls}">${cells.map((c, i) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`
  const language = (x: string) => (en ? LANGUAGE_EN[x] : x)
  const rights = samples().filter((s) => s.title === '인권선언 1조').sort((a, b) => a.size.sounds - b.size.sounds)
  const fable = samples().filter((s) => s.title === '북풍과 해')
  const of = (x: string) => fable.find((s) => s.language === x)!.size

  const sections: string[] = []
  let open = false
  for (const raw of readFileSync(join(ROOT, 'examples.tsv'), 'utf8').split('\n')) {
    const head = raw.match(/^# ── (.+) \| (.+)$/)
    if (head) sections.push(`${open ? '</div>' : ''}<h3>${esc(head[en ? 2 : 1])}</h3><div class="ex">`), (open = true)
    if (!raw || raw.startsWith('#') || raw.startsWith('루얀\t')) continue
    const cols = raw.split('\t')
    sections.push(`<div class="s"><div class="l">${line(cols[0])}</div><p>${esc(cols[en ? 2 : 1])}</p></div>`)
  }
  const { words, groups, after } = dictionary(lang)
  const json = (x: unknown) => JSON.stringify(x).replace(/</g, '\\u003c')

  const translation = (title: string) => (en ? samples().find((k) => k.title === title && k.language === '영어')?.text ?? FABLE_EN : samples().find((k) => k.title === title && k.language === '한국어')!.text)
  sections.push(`</div><h3>${t.sentences[2]}</h3><div class="ex hero">${samples().filter((s) => s.language === '루얀').map((s) => `<div class="s"><div class="l">${line(s.text)}</div><p>${esc(translation(s.title))}</p></div>`).join('')}</div>`)

  const sample = (spec: string, means: string) => `<div class="s"><div class="l">${line(compose(spec))}</div><p>${means}</p></div>`
  // A grammar word on its own is as high as its letters: the band for a final sound is cut off.
  const low = (s: Syl) => {
    used.set(blockId(s), s)
    return `<svg class="b" viewBox="0 0 ${CELL.w} ${BAND.c[0]}" style="height:${((2.5 * BAND.c[0]) / CELL.h).toFixed(2)}em"><use href="#${blockId(s)}" width="${CELL.w}" height="${CELL.h}"/></svg>`
  }
  // One sentence with its first syllable left open, and what each first syllable makes of it.
  const swap = (rest: string, rows: string[][]) => `<div class="swap"><div class="l"><i class="slot"></i>${line(compose(rest))}</div><ul>${rows.map(([w, means, how]) => `<li>${low(syl(w))}<b>${say(syl(w))}</b><span>${means}</span><small>${how}</small></li>`).join('')}</ul></div>`
  const tests = aiTest().filter((x) => en || x.lang === '한국어')
  const mel = word('나').syls![0]
  const fruit = word('과일')
  const other = en ? '<a href="../index.html" hreflang="ko" lang="ko">한국어</a>' : '<a href="en/index.html" hreflang="en" lang="en">English</a>'
  const body = `
<nav><a href="#dict">${t.dict[0]}</a>${other}</nav>
<header><div class="logo">${block(syl('lu'), 'g')}${block(word('무엇').syls![0])}</div>
<h1>${t.name} <span>${t.tagline}</span></h1>
${t.lead.split('\n').map((x) => `<p class="lead">${x}</p>`).join('')}</header>
<div class="ex hero first">${FIRST.map((x) => sample(x.spec, x[lang])).join('')}</div>

<h2>${t.why}</h2>
<h3>${t.acts[0]}</h3>
<p>${t.acts[1]}</p>
${swap('ta 지우다 ya 종이 이것', t.act)}
<h3>${t.sources[0]}</h3>
<p>${t.sources[1]}</p>
${swap('틀림 ta 있다 la 코드 이것', t.source)}
<h3>${t.slip[0]}</h3>
<p>${t.slip[1]}</p>
<div class="rule"><div>${card(blocks(eat.syls!), say(eat.syls![0]), en ? eat.glossEn : eat.gloss)}</div><div>${wrong}</div></div>
<h3>${t.plain[0]}</h3>
<p>${t.plain[1]}</p>

<h2>${t.ask[0]}</h2>
<p>${t.ask[1]}</p>
<div class="ask"><code>${t.ask[2]}</code><button onclick="navigator.clipboard.writeText(this.previousElementSibling.textContent).then(()=>{this.textContent='${t.ask[4]}'})">${t.ask[3]}</button></div>
<p class="note">${t.ask[5]}</p>
<h3>${t.works[0]}</h3>
<p>${t.works[1]}</p>
<div class="scroll"><table class="num test">${row(['', ...tests.map((x) => `Claude<br>${x.model}${en ? `<br>in ${LANGUAGE_EN[x.lang]}` : ''}`)], 'top')}${(['read', 'write', 'caught', 'calm'] as const).map((k, i) => row([t.works[i + 2], ...tests.map((x) => x[k])])).join('')}</table></div>
<p class="note">${t.works[6]}</p>

<h2>${t.tryIt[0]}</h2>
<p>${t.tryIt[1]}</p>
<textarea class="try" rows="2" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${t.tryIt[2]}" oninput="this.nextElementSibling.lastChild.textContent=this.value">${en ? toRoman(typed) : typed}</textarea>
<p class="note">${t.tryIt[3]}<span>${en ? toRoman(typed) : typed}</span></p>

<div id="dict"><h2>${t.dict[0]}</h2>
<p>${t.dict[1]}</p>
<input type="search" placeholder="${t.dict[2]}" aria-label="${t.dict[0]}" autocomplete="off" autocapitalize="off" spellcheck="false">
<div class="tabs">${groups.map((g) => `<button type="button">${g}</button>`).join('')}</div>
<p class="note" role="status"></p>
<div class="found"></div>
<button type="button" class="more" hidden></button>
<h3 hidden>${t.dict[3]}</h3>
<div class="ex use"></div></div>

<h2>${t.script[0]}</h2>
<p>${t.script[1]}</p>
<div class="build">${card(part(mel.o, '', ''), mel.o, t.parts[0])}<i>+</i>${card(part('', mel.v, ''), mel.v, t.parts[1])}<i>+</i>${card(part('', '', mel.c), mel.c, t.parts[2])}<i>=</i>${card(block(mel), say(mel), t.parts[3])}
<span class="gap"></span>${card(part('s', '', ''), 's', t.parts[0])}<i>+</i>${card(part('', 'a', ''), 'a', t.parts[1])}<i>=</i>${card(block({ o: 's', v: 'a', c: '' }, 'g'), say(syl('sa')), t.parts[4])}</div>
<h3>${t.letters[0]}</h3>
<div class="rule"><div>${letters(['p', 'b', 'm'])}</div><div>${letters(['t', 'd', 'n'])}</div><div>${letters(['k', 'g', 'ng'])}</div><div>${letters(['c', 'j'])}</div></div>
<p class="note">${t.letters[1]}</p>
<div class="rule"><div>${letters(['s', 'h', 'l'])}</div><div>${letters(['y', 'w'])}</div></div>
<p class="note">${t.letters[2]}</p>
<h3>${t.vowels[0]}</h3>
<div class="rule"><div>${VOWELS.map((v) => card(part('', v, ''), v, sound(v))).join('')}</div></div>
<p class="note">${t.vowels[1]}</p>
<h3>${t.finals}</h3>
<div class="rule"><div>${CODAS.map((c) => card(part('', '', c), c, '')).join('')}</div></div>

<h2>${t.grammar[0]}</h2>
<p>${t.grammar[1]}</p>
<div class="scroll"><table class="big"><tr><th></th>${VOWELS.map(column).join('')}</tr>${grid}</table></div>

<h2>${t.words[0]}</h2>
<p>${t.words[1]}</p>
<div class="build">${card(block(fruit.syls![0], 'h'), say(fruit.syls![0]), t.words[2])}<i>+</i>${card(block(fruit.syls![1]), say(fruit.syls![1]), t.words[3])}<i>=</i>${card(blocks(fruit.syls!), fruit.syls!.map(say).join(''), en ? fruit.glossEn : fruit.gloss)}</div>
<div class="scroll"><table class="big heads"><tr><th></th>${['a', 'e', 'u'].map(column).join('')}</tr>${heads}</table></div>
<h3>${t.pairs[0]}</h3>
<p>${t.pairs[1]}</p>
<div class="rule"><div>${pairs}</div></div>

<h2>${t.digits[0]}</h2>
<p>${t.digits[1]}</p>
<div class="rule"><div>${digits}</div></div>

<h2>${t.best[0]}</h2>
<p>${t.best[1]}</p>
<div class="two"><div><h3>${t.sizes[0]}</h3><table class="num">${row([t.sizes[1], t.sizes[2], t.sizes[3]], 'top')}${rights.map((s) => row([language(s.language), s.size.syllables, s.size.sounds], s.language === '루얀' ? 'me' : '')).join('')}</table></div>
<div><h3>${t.sizes[4]}</h3><table class="num">${row([t.sizes[5], t.sizes[6], t.sizes[7]], 'top')}${row([t.sizes[8], n.루얀소리, n.한국어소리])}${row([t.sizes[9], of('루얀').sounds, of('한국어').sounds])}${row([t.sizes[0], ...rights.filter((s) => s.language === '루얀' || s.language === '한국어').map((s) => s.size.sounds)])}</table>
<h3>${t.slips[0]}</h3><table class="num">${[n.비슷한소리, n.시끄러운소리, n.아무소리, n.받침놓침, n.음절놓침].map((x, i) => row([t.slips[i + 1], x])).join('')}</table></div></div>
<p class="note">${t.honest}</p>

<h2>${t.sentences[0]}</h2>
<p>${t.sentences[1]}</p>
${sections.join('\n')}
<footer>${t.footer}</footer>
`
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-34 -8 ${CELL.h + 16} ${CELL.h + 16}" fill="none" stroke="#b23a1e" color="#b23a1e" stroke-width="${STROKE + 4}" stroke-linecap="round" stroke-linejoin="round">${blockBody(word('무엇').syls![0])}</svg>`
  const symbols = [...used].map(([id, s]) => `<symbol id="${id}" viewBox="0 0 ${CELL.w} ${CELL.h}">${blockBody(s)}</symbol>`).join('')
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t.title}</title>
<meta name="description" content="${t.about}"><meta property="og:type" content="website"><meta property="og:url" content="${SITE}${en ? 'en/' : ''}"><meta property="og:title" content="${t.title}"><meta property="og:description" content="${t.about}"><meta property="og:image" content="${SITE}${en ? 'en/' : ''}card.png"><meta name="twitter:card" content="summary">
<link rel="alternate" hreflang="ko" href="${SITE}"><link rel="alternate" hreflang="en" href="${SITE}en/"><link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<style>@font-face{font-family:Luyan;src:url(data:font/ttf;base64,${Buffer.from(buildFont()).toString('base64')}) format("truetype")}${CSS}</style></head><body><svg width="0" height="0" style="position:absolute"><defs>${symbols}</defs></svg><main>${body}</main>
<script>{const words = ${json(words)};(${browse})(words, ${json(groups)}, (${finder})(words, ${json(after)}), ${json(t.found)})}</script></body></html>
`
}

const CSS = `
:root{color-scheme:light dark;--fg:#1c1b22;--bg:#faf8f3;--mut:#6f6d78;--line:#e3dfd4;--acc:#b23a1e;--head:#1f6a8c;--card:#fff}
@media (prefers-color-scheme:dark){:root{--fg:#edebe4;--bg:#15151a;--mut:#9c9aa6;--line:#2d2c35;--acc:#ff9a6b;--head:#7cc4e4;--card:#1e1d25}}
*{box-sizing:border-box}body{margin:0;font:16px/1.65 system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:var(--fg);background:var(--bg);word-break:keep-all;overflow-wrap:break-word}
main{max-width:1000px;margin:0 auto;padding:40px 22px 90px}nav{float:right;font-size:14.5px;color:var(--mut)}nav a+a{margin-left:16px}
h1{font-size:40px;line-height:1.3;margin:12px 0 8px;letter-spacing:-.02em}h1 span{font-weight:400;color:var(--mut);font-size:24px;margin-left:4px}
@media (max-width:600px){h1 span{display:block;font-size:19px;margin:0}}
h2{font-size:25px;margin:56px 0 8px;padding-top:18px;border-top:1px solid var(--line)}h3{font-size:17px;margin:30px 0 8px}
p{margin:6px 0 12px}.lead{font-size:19px;max-width:44em}.note{color:var(--mut);font-size:14.5px}em{font-style:normal;color:var(--acc)}a{color:inherit}
svg.b{width:${((2.5 * CELL.w) / CELL.h).toFixed(2)}em;height:2.5em;fill:none;stroke:currentColor;stroke-width:${STROKE};stroke-linecap:round;stroke-linejoin:round;display:block;margin:0 auto}
.bs{display:inline-flex}.pair{gap:.35em}.bs svg.b{margin:0}.g{color:var(--acc)}.h{color:var(--head)}.logo{display:flex;gap:10px;font-size:54px}.logo svg{margin:0}
.try{display:block;width:100%;margin:10px 0 6px;padding:14px 18px;font:48px/1.35 Luyan,system-ui,sans-serif;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:12px;resize:vertical}
.try:focus,#dict input:focus{outline:2px solid var(--acc);outline-offset:1px}
#dict input{display:block;width:100%;margin:14px 0 12px;padding:12px 18px;font:inherit;font-size:19px;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:12px;-webkit-appearance:none;appearance:none}
.tabs{display:flex;flex-wrap:wrap;gap:6px}.tabs button{padding:3px 12px;color:var(--fg);background:none;border:1px solid var(--line);border-radius:20px}
.tabs [aria-pressed=true]{color:var(--bg);background:var(--fg);border-color:var(--fg)}#dict .note{margin:14px 0}
.found{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(min(150px,48%),1fr));margin-bottom:14px}
.found button{display:flex;flex-direction:column;align-items:flex-start;padding:10px 14px 11px;text-align:left;white-space:normal;line-height:1.45;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:10px}
.found button:hover{border-color:var(--acc)}.found small{color:var(--mut);font-size:12.5px}
.ly{font:32px/1.4 Luyan}
code{font:13.5px ui-monospace,Menlo,monospace;background:var(--card);border:1px solid var(--line);border-radius:5px;padding:1px 5px}
.first{max-width:700px}.swap{max-width:700px;margin:12px 0 26px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px 4px}
.slot{width:2em;height:1.75em;border:1.5px dashed var(--acc);border-radius:8px}
.swap ul{list-style:none;margin:8px 0 0;padding:0}.swap li{display:grid;grid-template-columns:auto 1.7em 1fr auto;align-items:center;gap:0 14px;padding:9px 0;border-top:1px solid var(--line)}
.swap li svg{margin:0;font-size:19px;color:var(--acc)}.swap li b{color:var(--acc)}.swap li small{color:var(--mut);font-size:14px}
.ask{display:flex;gap:12px;align-items:flex-start;max-width:700px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.ask code{flex:1;border:0;padding:0;background:none;font-family:inherit;font-size:16px;line-height:1.65;overflow-wrap:anywhere}
button{font:inherit;font-size:14.5px;color:var(--bg);background:var(--acc);border:0;border-radius:8px;padding:6px 14px;cursor:pointer;white-space:nowrap}
.num.test{max-width:700px}.test .top td{white-space:nowrap}
@media (max-width:600px){#dict input:not(:placeholder-shown)+.tabs{display:none}.swap li{grid-template-columns:auto 1.7em 1fr}.swap li small{grid-column:3}.ask{display:block}.ask button{display:block;margin-top:12px}}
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
