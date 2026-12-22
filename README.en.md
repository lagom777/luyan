# Luyan

[한국어](README.md)

**The language that says how you know.** A new constructed language for the age of AI, built to be hard to misunderstand, whether you are talking to a person or to an AI.

**[See it and try writing it → lagom777.github.io/luyan/en](https://lagom777.github.io/luyan/en/)**

![Two sentences in the Luyan script: Do you trust the information the AI showed you? / I trust it because I checked it.](그림/sentence.en.svg)

Luyan is a language for people to speak and write, not a programming language. Its script and its words are borrowed from no other language. This repository holds all of it: the script and a font, the grammar, a dictionary of 287 words, examples, and a tool that analyzes sentences and points out mistakes.

The name, `lu yan`, is Luyan for **“how?”**. When someone tells you something, you often want to ask “how do you know?” In Luyan, the first syllable has already answered.

## The same news, five ways of knowing it

As more and more of what we read is written, summarized or translated by AI, it gets harder to tell what someone saw, what they heard, and what a machine made up. To state anything in Luyan, you have to pick one of five openings. Without one, it is not a sentence.

| Luyan | How do you know? | Meaning |
|---|---|---|
| `sa bahol te tuk` | **sa**: I see it myself | It’s raining. |
| `se bahol di tuk` | **se**: the ground is wet, so… | It must have rained. |
| `ci bahol tu tuk la dup` | **ci**: a person told me | They say it will rain tomorrow. |
| `co bahol tu tuk la dup` | **co**: an AI, a search or a record says so | The forecast says it will rain tomorrow. |
| `su bahol tu tuk la dup` | **su**: I’m guessing | It’ll rain tomorrow, I guess. |

Sources can be stacked: `ci muk di dim wa co jutol ta gulul` means “they told me that the AI said the screen is broken.”

## What else is different

- **The first syllable says what you are doing.** Questions start with `ka`, requests with `gi`, commands with `go`, promises with `hi`. You don’t have to wait for the end.
- **Every sentence has exactly one reading.** Who did what, to what, and where is always marked, so a person and a program find the same structure.
- **A slip of the ear does not make another word.** No two words differ in just one similar sound. Hear p as b, or e as i, and you get a word that doesn’t exist, so you, or an AI, know to ask again. A checker enforces this for every new word.
- **The grammar fits in one table.** 35 grammar words, and no conjugation, plural, gender or honorifics.

## Building a sentence

```
sa        mel  di      meng  ya     gewat
[direct]  I    [past]  eat   [obj]  fruit
→ I ate fruit.
```

The order is `opening + subject + tense + predicate + ya object`. The opening (`sa`) says what kind of sentence it is and how you know; the tense word (`di`) says when, and starts the predicate. Modifiers come after what they modify (`gewat gon` is “big fruit”), and words never change their form.

The 117 most common words are one syllable. The rest are two, and the first syllable, the **head**, tells you the class: in `gewat` (fruit), `ge` means a thing; in `bahol` (rain), `ba` means nature.

| Luyan | Meaning |
|---|---|
| `ho yel` | Hello! |
| `ka dun di meng` | Have you eaten? |
| `sa di. sa mel di meng ya gewat` | Yes. I had some fruit. |
| `gi ta dim nabil` | Please speak slowly. |
| `go ta gucal ya jugel ceng` | Delete this file. (a command to an AI) |
| `ku ta meng no budil` | Let’s all eat together. |
| `sa bo dun ta tuk mu mel tu dit` | If you come, I will be happy. |
| `ka kang yan di kup ya tem ceng` | Who wrote this message? |
| `sa kit di kup ya tem ceng` | The AI wrote it. (`kit` is a pronoun for AIs) |

The [web page](https://lagom777.github.io/luyan/en/) has 65 examples with word-by-word meanings.

## The script

![The Luyan script: sixteen consonants, five vowels, and how a block is built](그림/letters.en.svg)

One block is one syllable. Three rules give you all sixteen consonants:

- **Add a dot and it is voiced**: p→b, t→d, k→g, c→j
- **Close the open side and it is nasal**: p→m, t→n, k→ng
- **y and w are the vowel marks of i and u, grown large** (a stroke, a ring)

Say `c` as in “ch”, and a e i o u as in “ah eh ee oh oo”. Grammar words have no final sound, so their blocks are lower, and you can see the skeleton of a sentence at a glance.

## Try it

**No installation**: open [lagom777.github.io/luyan/en](https://lagom777.github.io/luyan/en/) and type.

**Font**: install [`루얀.ttf`](루얀.ttf) and pick the font “Luyan”. Then type the plain letters, `sa mel di meng ya gewat`, and they appear in the script. The text itself stays as you typed it. Checked on macOS and in a Chromium browser, not yet on Windows or Linux.

**Tool**: you need Node.js 23.6 or later and nothing else. It explains sentences and mistakes in Korean for now.

```bash
git clone https://github.com/lagom777/luyan
cd luyan
bin/luyan "sa mel di meng ya gewat gon la cut"
```

**Teach an AI**: give it [`llms.txt`](llms.txt), and it can read and translate Luyan. The whole language is in that one file (in Korean).

## Is it the most efficient language?

**Nobody can say that.** This is all that has been measured. The number of sounds (each consonant and vowel) is closer to speaking time than the number of syllables.

| Number of sounds | Luyan | Korean | Mandarin | English | Spanish | Japanese |
|---|---|---|---|---|---|---|
| Universal Declaration of Human Rights, Article 1 | 89 | 149 | 107 | 121 | 139 | 171 |
| The fable “The North Wind and the Sun” | 319 | 300 | | | | |
| 65 example sentences | 1383 | 1350 | | | | |

| One thing misheard in the examples | …and it still passes for a sentence |
|---|---|
| a similar sound (p/b, e/i, final n/m …) | **0%** |
| also sounds that blur in noise (p/t/k, a/e …) | 6% |
| any sound at all | 15% |
| a final sound missed | 2% |
| a whole syllable missed | 49% |

- Everyday sentences are about as long as in Korean. Formal text is shorter.
- The Luyan translations were made by the people who made Luyan, so they may flatter it. All of these numbers are calculated. Nobody has spoken Luyan in real life yet.
- Languages seem to trade the information in a syllable against speed, and all end up near 39 bits a second ([Coupé et al., 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6984970)). Luyan is not after faster speech. It is after **speech you do not have to ask about twice**.

## What is where

| File | What it is |
|---|---|
| [`GRAMMAR.md`](GRAMMAR.md) | The full grammar and the rules for making words (in Korean) |
| [`lexicon.tsv`](lexicon.tsv) | 287 words with Korean and English meanings |
| [`examples.tsv`](examples.tsv), [`texts.tsv`](texts.tsv) | Examples in Luyan, Korean and English, and the texts used for comparison |
| [`루얀.ttf`](루얀.ttf) | The font |
| [`src/`](src), [`bin/`](bin), [`tests/`](tests) | Analyzer, checker and font builder (TypeScript, no dependencies), the command, the tests |

## Status

v0.2. The grammar, the script, the font and a basic vocabulary are in place. Still missing: recordings, specialist vocabulary, a learning app, an English edition of the full grammar, and above all **people who have tried speaking it**.

## License

MIT, see [`LICENSE`](LICENSE). Use it, change it and share it freely.
