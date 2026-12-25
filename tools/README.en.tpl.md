# Luyan

[한국어](README.md)

**A language for talking to AI.**

An AI was asked to make a language that is good for talking to AI, and this is what it made. (It is a language to speak and write, not a programming language.) The first syllable says whether you are giving a command, asking or telling, and, if you are telling, how you know. People can use it with each other too.

**[See it and try writing it → lagom777.github.io/luyan/en](https://lagom777.github.io/luyan/en/)**

![Three sentences in the Luyan script: Delete this file. / The AI wrote this message. / I think the AI is wrong. Please check again.](그림/sentence.en.svg)

Its script and its words are borrowed from no other language. Its name, `{{~lu 무엇}}`, is Luyan for **“how?”**. This repository holds all of it: the script and a font, the grammar, a dictionary of {{#뜻말}} words, examples, a manual to give to an AI, and a sentence analyzer.

## Why it is good for talking to AI

### The first syllable tells a command from a question

Write “delete this file” without punctuation, and it could be a command or a question. In Luyan, the first syllable is different.

| Luyan | Meaning | |
|---|---|---|
| **{{~go}}** {{~ta 지우다 ya 종이 이것}} | Delete this file. | a command |
| **{{~gi}}** {{~ta 지우다 ya 종이 이것}} | Please delete this file. | a request |
| **{{~ka}}** {{~ta 지우다 ya 종이 이것}} | Delete this file? | a question |
| **{{~ku}}** {{~ta 지우다 ya 종이 이것}} | Let’s delete this file. | a suggestion |

### You can see whether an AI checked or guessed

To say that something is so, you have to pick one of five ways of knowing it. Without one, it is not a sentence. That goes for an AI’s answers and for yours.

| Luyan | Meaning | How do you know? |
|---|---|---|
| **{{~sa}}** {{~틀림 ta 있다 la 코드 이것}} | There is an error in this code. | I ran it and saw it |
| **{{~se}}** {{~틀림 ta 있다 la 코드 이것}} | There must be an error in this code. | I worked it out from the result |
| **{{~ci}}** {{~틀림 ta 있다 la 코드 이것}} | I’m told there is an error in this code. | a person told me |
| **{{~co}}** {{~틀림 ta 있다 la 코드 이것}} | It says there is an error in this code. | an AI, a search or a record says so |
| **{{~su}}** {{~틀림 ta 있다 la 코드 이것}} | There may be an error in this code. | I’m guessing |

Sources can be stacked: `{{~ci 그이 di 말하다 wa co 화면 ta 부수다}}` means “they told me that the AI said the screen is broken.”

### You notice when you mishear

No two words differ in just one similar sound. Hear p as b, or e as i, and you get a word that does not exist, so you, or an AI, can tell and ask again. A checker enforces this for every new word.

### One reading, and little to memorize

Who did what, to what, and where is always marked, so a person and a program find the same structure. There are {{#문법말}} grammar words, and no conjugation, plural, gender or honorifics.

## Use it with your AI

Paste this into the AI you use. The grammar, every word and the examples are in one file, [`llms.txt`](llms.txt). The file is in Korean, but you can talk with the AI in English. If your AI cannot open web addresses, paste in the contents of the file.

```
Read https://lagom777.github.io/luyan/llms.txt and talk with me in Luyan, written in Latin letters. Add the English meaning to everything you say.
```

Does it work? AIs that had never seen Luyan were given that file and nothing else, and tested on new sentences (23 December 2026, when it had 287 words).

| | Claude Haiku 5.5, in English | Claude Haiku 5.5, in Korean | Claude Sonnet 5.6, in Korean |
|---|---|---|---|
| Read Luyan and say what it means | {{#영어 Haiku 5.5 읽기}} | {{#한국어 Haiku 5.5 읽기}} | {{#한국어 Sonnet 5.6 읽기}} |
| Write Luyan | {{#영어 Haiku 5.5 쓰기}} | {{#한국어 Haiku 5.5 쓰기}} | {{#한국어 Sonnet 5.6 쓰기}} |
| Spot the word written with one wrong sound | {{#영어 Haiku 5.5 짚기}} | {{#한국어 Haiku 5.5 짚기}} | {{#한국어 Sonnet 5.6 짚기}} |
| Leave a correct sentence alone | {{#영어 Haiku 5.5 의심}} | {{#한국어 Haiku 5.5 의심}} | {{#한국어 Sonnet 5.6 의심}} |

The questions were written by the makers of Luyan, and it was a test in writing, not in speech. AIs from other companies have not been tested yet. Every question and answer is in [`ai-test.tsv`](ai-test.tsv).

## Building a sentence

```
{{=sa 나 di 먹다 ya 과일}}
→ I ate fruit.
```

The order is `opening + subject + tense + predicate + {{~ya}} object`. The opening (`{{~sa}}`) says what kind of sentence it is and how you know; the tense word (`{{~di}}`) says when, and starts the predicate. Modifiers come after what they modify (`{{~과일 큰}}` is “big fruit”), and words never change their form.

The {{#짧은말}} most common words are one syllable. The rest are two, and the first syllable, the **head**, tells you the class: in `{{~과일}}` (fruit), `{{^물건}}` means a thing; in `{{~비}}` (rain), `{{^자연}}` means nature.

Two words make a new one. The first is the core and the second describes it: `{{~때 꽃}}` (time + flower) is spring, `{{~문 빛}}` (door + light) is a window, `{{~옷 발}}` (clothes + foot) is shoes. There are {{#겹말}} of these, so there is less to memorize.

| Luyan | Meaning |
|---|---|
| `{{~ho 안녕}}` | Hello! |
| `{{~ka 너 di 먹다}}` | Have you eaten? |
| `{{~sa di. sa 나 di 먹다 ya 과일}}` | Yes. I had some fruit. |
| `{{~gi ta 말하다 느린}}` | Please speak slowly. |
| `{{~go ta 지우다 ya 종이 이것}}` | Delete this file. (a command to an AI) |
| `{{~ku ta 먹다 no 무리}}` | Let’s all eat together. |
| `{{~sa bo 너 ta 오다 mu 나 tu 기쁜}}` | If you come, I will be happy. |
| `{{~ka 사람 무엇 di 쓰다 ya 메시지 이것}}` | Who wrote this message? |
| `{{~sa 그AI di 쓰다 ya 메시지 이것}}` | The AI wrote it. (`{{~그AI}}` is a pronoun for AIs) |

The [web page](https://lagom777.github.io/luyan/en/) has {{#예문}} examples with word-by-word meanings, and a dictionary you can search.

## The script

![The Luyan script: sixteen consonants, five vowels, and how a block is built](그림/letters.en.svg)

One block is one syllable. Three rules give you all sixteen consonants:

- **Add a dot and it is voiced**: p→b, t→d, k→g, c→j
- **Close the open side and it is nasal**: p→m, t→n, k→ng
- **y and w are the vowel marks of i and u, grown large** (a stroke, a ring)

Say `c` as in “ch”, and a e i o u as in “ah eh ee oh oo”. Grammar words have no final sound, so their blocks are lower, and you can see the skeleton of a sentence at a glance.

## Write it in the script

**No installation**: open [lagom777.github.io/luyan/en](https://lagom777.github.io/luyan/en/) and type.

**Font**: install [`루얀.ttf`](루얀.ttf) and pick the font “Luyan”. Then type the plain letters, `{{~sa 나 di 먹다 ya 과일}}`, and they appear in the script. The text itself stays as you typed it. Checked on macOS and in a Chromium browser, not yet on Windows or Linux.

**Tool**: you need Node.js 23.6 or later and nothing else. It explains sentences and mistakes in Korean for now.

```bash
git clone https://github.com/lagom777/luyan
cd luyan
bin/luyan "{{~sa 나 di 먹다 ya 과일 큰 la 집}}"
```

## Is it the most efficient language?

**Nobody can say that.** This is all that has been measured. The number of sounds (each consonant and vowel) is closer to speaking time than the number of syllables.

| Number of sounds | Luyan | Korean | Mandarin | English | Spanish | Japanese |
|---|---|---|---|---|---|---|
| Universal Declaration of Human Rights, Article 1 | {{#인권선언 1조 루얀}} | {{#인권선언 1조 한국어}} | {{#인권선언 1조 중국어}} | {{#인권선언 1조 영어}} | {{#인권선언 1조 스페인어}} | {{#인권선언 1조 일본어}} |
| The fable “The North Wind and the Sun” | {{#북풍과 해 루얀}} | {{#북풍과 해 한국어}} | | | | |
| {{#예문}} example sentences | {{#루얀소리}} | {{#한국어소리}} | | | | |

| One thing misheard in the examples | …and it still passes for a sentence |
|---|---|
| a similar sound (p/b, e/i, final n/m …) | **{{#비슷한소리}}** |
| also sounds that blur in noise (p/t/k, a/e …) | {{#시끄러운소리}} |
| any sound at all | {{#아무소리}} |
| a final sound missed | {{#받침놓침}} |
| a whole syllable missed | {{#음절놓침}} |

- Formal text is short, but short everyday sentences come out longer than in Korean ({{#하루소리비}} times the sounds in the “Everyday life” examples), mostly because every sentence also says how you know and when.
- The Luyan translations were made by the people who made Luyan, so they may flatter it. All of these numbers are calculated. Nobody has spoken Luyan in real life yet.
- Languages seem to trade the information in a syllable against speed, and all end up near 39 bits a second ([Coupé et al., 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6984970)). Luyan is not after faster speech. It is after **speech you do not have to ask about twice**.

## What is where

| File | What it is |
|---|---|
| [`GRAMMAR.md`](GRAMMAR.md) | The full grammar and the rules for making words (in Korean) |
| [`lexicon.tsv`](lexicon.tsv), [`compounds.tsv`](compounds.tsv) | {{#뜻말}} words and {{#겹말}} pairings of them, with Korean and English meanings |
| [`examples.tsv`](examples.tsv), [`texts.tsv`](texts.tsv) | Examples in Luyan, Korean and English, and the texts used for comparison |
| [`llms.txt`](llms.txt), [`ai-test.tsv`](ai-test.tsv) | The manual to give to an AI, and the test of AIs that had read only that |
| [`루얀.ttf`](루얀.ttf) | The font |
| [`src/`](src), [`bin/`](bin), [`tests/`](tests) | Analyzer, checker and font builder (TypeScript, no dependencies), the command, the tests |

## Status

v0.2. The grammar, the script, the font and a basic vocabulary are in place. Still missing: recordings, specialist vocabulary, a learning app, an English edition of the full grammar, and above all **people who have tried speaking it**.

## License

MIT, see [`LICENSE`](LICENSE). Use it, change it and share it freely.
