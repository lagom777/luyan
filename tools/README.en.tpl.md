# Luyan

[한국어](README.md)

**The language that says how you know.** A new constructed language for the age of AI, built to be hard to misunderstand, whether you are talking to a person or to an AI.

**[See it and try writing it → lagom777.github.io/luyan/en](https://lagom777.github.io/luyan/en/)**

![Two sentences in the Luyan script: Do you trust the information the AI showed you? / I trust it because I checked it.](그림/sentence.en.svg)

Luyan is a language for people to speak and write, not a programming language. Its script and its words are borrowed from no other language. This repository holds all of it: the script and a font, the grammar, a dictionary of {{#뜻말}} words, examples, and a tool that analyzes sentences and points out mistakes.

The name, `{{~lu 무엇}}`, is Luyan for **“how?”**. When someone tells you something, you often want to ask “how do you know?” In Luyan, the first syllable has already answered.

## The same news, five ways of knowing it

As more and more of what we read is written, summarized or translated by AI, it gets harder to tell what someone saw, what they heard, and what a machine made up. To state anything in Luyan, you have to pick one of five openings. Without one, it is not a sentence.

| Luyan | How do you know? | Meaning |
|---|---|---|
| `{{~sa 비 te 오다}}` | **{{~sa}}**: I see it myself | It’s raining. |
| `{{~se 비 di 오다}}` | **{{~se}}**: the ground is wet, so… | It must have rained. |
| `{{~ci 비 tu 오다 la 내일}}` | **{{~ci}}**: a person told me | They say it will rain tomorrow. |
| `{{~co 비 tu 오다 la 내일}}` | **{{~co}}**: an AI, a search or a record says so | The forecast says it will rain tomorrow. |
| `{{~su 비 tu 오다 la 내일}}` | **{{~su}}**: I’m guessing | It’ll rain tomorrow, I guess. |

Sources can be stacked: `{{~ci 그이 di 말하다 wa co 화면 ta 부수다}}` means “they told me that the AI said the screen is broken.”

## What else is different

- **The first syllable says what you are doing.** Questions start with `{{~ka}}`, requests with `{{~gi}}`, commands with `{{~go}}`, promises with `{{~hi}}`. You don’t have to wait for the end.
- **Every sentence has exactly one reading.** Who did what, to what, and where is always marked, so a person and a program find the same structure.
- **A slip of the ear does not make another word.** No two words differ in just one similar sound. Hear p as b, or e as i, and you get a word that doesn’t exist, so you, or an AI, know to ask again. A checker enforces this for every new word.
- **The grammar fits in one table.** {{#문법말}} grammar words, and no conjugation, plural, gender or honorifics.

## Building a sentence

```
{{=sa 나 di 먹다 ya 과일}}
→ I ate fruit.
```

The order is `opening + subject + tense + predicate + {{~ya}} object`. The opening (`{{~sa}}`) says what kind of sentence it is and how you know; the tense word (`{{~di}}`) says when, and starts the predicate. Modifiers come after what they modify (`{{~과일 큰}}` is “big fruit”), and words never change their form.

The {{#짧은말}} most common words are one syllable. The rest are two, and the first syllable, the **head**, tells you the class: in `{{~과일}}` (fruit), `{{^물건}}` means a thing; in `{{~비}}` (rain), `{{^자연}}` means nature.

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

The [web page](https://lagom777.github.io/luyan/en/) has {{#예문}} examples with word-by-word meanings.

## The script

![The Luyan script: sixteen consonants, five vowels, and how a block is built](그림/letters.en.svg)

One block is one syllable. Three rules give you all sixteen consonants:

- **Add a dot and it is voiced**: p→b, t→d, k→g, c→j
- **Close the open side and it is nasal**: p→m, t→n, k→ng
- **y and w are the vowel marks of i and u, grown large** (a stroke, a ring)

Say `c` as in “ch”, and a e i o u as in “ah eh ee oh oo”. Grammar words have no final sound, so their blocks are lower, and you can see the skeleton of a sentence at a glance.

## Try it

**No installation**: open [lagom777.github.io/luyan/en](https://lagom777.github.io/luyan/en/) and type.

**Font**: install [`루얀.ttf`](루얀.ttf) and pick the font “Luyan”. Then type the plain letters, `{{~sa 나 di 먹다 ya 과일}}`, and they appear in the script. The text itself stays as you typed it. Checked on macOS and in a Chromium browser, not yet on Windows or Linux.

**Tool**: you need Node.js 23.6 or later and nothing else. It explains sentences and mistakes in Korean for now.

```bash
git clone https://github.com/lagom777/luyan
cd luyan
bin/luyan "{{~sa 나 di 먹다 ya 과일 큰 la 집}}"
```

**Teach an AI**: give it [`llms.txt`](llms.txt), and it can read and translate Luyan. The whole language is in that one file (in Korean).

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

- Everyday sentences are about as long as in Korean. Formal text is shorter.
- The Luyan translations were made by the people who made Luyan, so they may flatter it. All of these numbers are calculated. Nobody has spoken Luyan in real life yet.
- Languages seem to trade the information in a syllable against speed, and all end up near 39 bits a second ([Coupé et al., 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6984970)). Luyan is not after faster speech. It is after **speech you do not have to ask about twice**.

## What is where

| File | What it is |
|---|---|
| [`GRAMMAR.md`](GRAMMAR.md) | The full grammar and the rules for making words (in Korean) |
| [`lexicon.tsv`](lexicon.tsv) | {{#뜻말}} words with Korean and English meanings |
| [`examples.tsv`](examples.tsv), [`texts.tsv`](texts.tsv) | Examples in Luyan, Korean and English, and the texts used for comparison |
| [`루얀.ttf`](루얀.ttf) | The font |
| [`src/`](src), [`bin/`](bin), [`tests/`](tests) | Analyzer, checker and font builder (TypeScript, no dependencies), the command, the tests |

## Status

v0.2. The grammar, the script, the font and a basic vocabulary are in place. Still missing: recordings, specialist vocabulary, a learning app, an English edition of the full grammar, and above all **people who have tried speaking it**.

## License

MIT, see [`LICENSE`](LICENSE). Use it, change it and share it freely.
